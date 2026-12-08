import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { pageKind, rowLine, rowMine, rowResults, tournamentFeed, tournamentId, tournamentPath, tournamentRow } from '../src/play/tournaments-model.ts';

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const HOUR = 3600000;

// The members who look at the list.
const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const TEM = { id: 'u_tem', firstName: 'Дорж', lastName: 'Тэмүүлэн', name: 'Тэмүүлэн Дорж' };
const ENKH = { id: 'u_enkh', firstName: 'Сараа', lastName: 'Энхжин', name: 'Энхжин Сараа' };
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };

// A card on Sky Resort: par on every hole as far as `upto`, the first |toPar|
// holes one stroke under it, or over.
const PARS = coursePars('sky') as Record<number, number>;
const card = (toPar = 0, upto = 18) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));

const FIELD = () => ({
  u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male' },
  u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male' },
  u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female' },
  p_guest: { name: 'John Smith' },
});
// The second round is on the course: Тэмүүлэн and a guest level at −3 after
// nine, Ганболд −1 after twelve, Энхжин (+4) not out yet.
const ON_COURSE = () => ({
  u_gan: { 1: card(-2), 2: card(1, 12) },
  u_tem: { 1: card(-3), 2: card(0, 9) },
  u_enkh: { 1: card(4) },
  p_guest: { 1: card(-3), 2: card(0, 9) },
});
// Every card in: Ганболд wins it at −5.
const ALL_IN = () => ({
  u_gan: { 1: card(-2), 2: card(-3) },
  u_tem: { 1: card(-3), 2: card(0) },
  u_enkh: { 1: card(4), 2: card(2) },
  p_guest: { 1: card(-3), 2: card(1) },
});
// Stroke play over two rounds at Sky Resort, 21 and 22 August 2026.
const OPEN = ({ scores = ON_COURSE(), players = {}, ...extra }: { scores?: object; players?: object; [k: string]: unknown } = {}): Tournament => ({
  id: 'tn_open', name: 'UB Open', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22',
  ...extra,
  sp: { players: { ...FIELD(), ...players }, scores: scores as Record<string, unknown> },
});

// Teams of two with one ball each, three of them level at −2.
const SCRAMBLE = (): Tournament => ({
  id: 'tn_scr', name: 'Scramble Day', format: 'scramble', course: 'sky', par: 72, rounds: 1, spTeamSize: 2,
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
    scores: { 'u_gan+u_tem': { 1: card(-2) }, 'u_a+u_enkh': { 1: card(-2) }, 'u_b+u_c': { 1: card(-2, 16) } },
  },
});

// Match play in two teams over two days, 5 and 6 September 2026.
const holes = (...results: string[]) => Object.fromEntries(results.map((r, i) => [i + 1, r]));
const wonBy = (k: string) => holes(...Array(10).fill(k));
const allHalved = () => holes(...Array(18).fill('h'));
const SESSIONS = () => ({
  s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES' },
  s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL' },
  s3: { id: 's3', day: 2, number: 1, format: 'SINGLES' },
});
const PLAYOFF = { playoff: true, holeList: [1, 8, 9], totalHoles: 3 };
const CUP = (rows: [string, object, object?][], mp: object = {}): Tournament => ({
  id: 'tn_cup', name: 'M Cup', format: 'ryder', venue: 'Chinggis Khaan Golf Course',
  startDate: '2026-09-05', endDate: '2026-09-06',
  mp: {
    teams: { a: { name: 'Altai Holding', short: 'ALTAI' }, b: { name: 'Wellcom', short: 'WELLCOM' } },
    roster: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', teamId: 'a' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', teamId: 'b' },
      p_a2: { name: 'A Two', teamId: 'a' }, p_b2: { name: 'B Two', teamId: 'b' },
    },
    sessions: SESSIONS(),
    matches: Object.fromEntries(rows.map(([sessionId, hs, more], i) => [`m${i + 1}`, { id: `m${i + 1}`, sessionId, number: i + 1, holes: hs, ...more }])),
    ...mp,
  },
});
const CUP_LIVE = () => CUP([['s1', wonBy('a')], ['s1', allHalved()], ['s2', holes('a', 'h')], ['s2', {}], ['s3', {}]]);
const LEVEL_ROWS = (): [string, object][] => [['s1', wonBy('a')], ['s2', wonBy('b')], ['s3', allHalved()]];
const PLAYOFF_MP = { sessions: { ...SESSIONS(), sPo: { id: 'sPo', day: 2, number: 2, format: 'FOURSOMES', playoff: true } } };
const DRAW = (): Tournament => ({
  id: 'tn_draw', name: 'Match Play Championship', format: 'match', startDate: '2026-06-06', endDate: '2026-06-07',
  mp: {
    roster: { u_gan: { name: 'Ганболд Бат' }, u_tem: { name: 'Тэмүүлэн Дорж' }, u_enkh: { name: 'Энхжин Сараа' }, p_guest: { name: 'John Smith' } },
    matches: { m1: { id: 'm1', number: 1, holes: holes('a', 'a') }, m2: { id: 'm2', number: 2, holes: wonBy('b') } },
  },
});
// A record from before scores were kept in the app.
const SHEET = (): Tournament => ({
  id: 'tn_sheet', name: 'Autumn Cup 2025', venue: 'Mt. Bogd Golf Club', startDate: '2025-09-13', endDate: '2025-09-14',
  entries: [
    { name: 'Бат Ганболд', total: -4, thru: 'F', status: '', rounds: [-2, -2] },
    { name: 'Дорж Тэмүүлэн', total: 0, thru: 'F', status: '', rounds: [0, 0] },
  ],
});

test('a tournament opens on its own page of the site, and only there', () => {
  assert.equal(tournamentPath('tn_1765000000000_ab3d'), '/tournament/tn_1765000000000_ab3d');
  assert.equal(tournamentPath(' tn_demo '), '/tournament/tn_demo');
  for (const id of ['', ' ', 'a/b', '../admin', 'tn 1', 'tn?x=1', 'tn#top', 'constructor', '__proto__', 'toString', 'x'.repeat(81), 7, null, undefined, {}]) {
    assert.equal(tournamentPath(id), null, String(id));
  }
});

test('the id a tournament is opened by: a key and nothing more', () => {
  assert.equal(tournamentId('tn_1765000000000_ab3d'), 'tn_1765000000000_ab3d');
  assert.equal(tournamentId(' tn_demo '), 'tn_demo');
  assert.equal(tournamentId('x'.repeat(80)), 'x'.repeat(80));
  // Nothing that could address a place inside another record, or another page.
  for (const id of ['', ' ', 'a/b', '../admin', 'a.b', 'tn 1', 'tn?x=1', 'tn#top', 'a$b', 'a[b]', 'constructor', '__proto__', 'toString', 'x'.repeat(81), 7, null, undefined, {}, ['tn_demo']]) {
    assert.equal(tournamentId(id), null, String(id));
  }
});

test('whose page a tournament’s is: the app’s for a board, V1’s for match play', () => {
  assert.equal(pageKind(OPEN()), 'board');
  assert.equal(pageKind(SCRAMBLE()), 'board');
  assert.equal(pageKind(SHEET()), 'board');
  assert.equal(pageKind(OPEN({ spScoring: 'stableford' })), 'board');
  assert.equal(pageKind(CUP_LIVE()), 'web');
  assert.equal(pageKind(DRAW()), 'web');
  // A cup that carries a board of saved lines is still a cup.
  assert.equal(pageKind({ ...CUP_LIVE(), entries: SHEET().entries }), 'web');
  // A record that names no format is stroke play, as V1 reads it.
  assert.equal(pageKind({ id: 'tn_bare' }), 'board');
});

// ---- The line under the name ----

test('being played, a board: the round where there is more than one, the course, the field', () => {
  assert.equal(rowLine(OPEN(), 'live', t), '2-р тойрог · Sky Resort Golf Club · 4 тоглогч');
  // Nobody out in the second round yet: the first.
  assert.equal(rowLine(OPEN({ scores: { u_gan: { 1: card(0, 3) } } }), 'live', t), '1-р тойрог · Sky Resort Golf Club · 4 тоглогч');
  // One round has no number to tell.
  assert.equal(rowLine(OPEN({ rounds: 1 }), 'live', t), 'Sky Resort Golf Club · 4 тоглогч');
  // What the record does not say is left out.
  assert.equal(rowLine(OPEN({ rounds: 1, venue: '' }), 'live', t), '4 тоглогч');
  assert.equal(rowLine({ id: 'tn_bare' }, 'live', t), '');
});

test('being played, match play: the day, the matches that are out, the field', () => {
  assert.equal(rowLine(CUP_LIVE(), 'live', t), '1 дэх өдөр · 1 матч явагдаж байна · 4 тоглогч');
  const two = CUP([['s1', wonBy('a')], ['s3', holes('a')], ['s3', holes('b', 'b')]]);
  assert.equal(rowLine(two, 'live', t), '2 дахь өдөр · 2 матч явагдаж байна · 4 тоглогч');
  // Nobody out: the course stands where the matches would.
  const lunch = CUP([['s1', wonBy('a')], ['s2', {}], ['s3', {}]]);
  assert.equal(rowLine(lunch, 'live', t), '1 дэх өдөр · Chinggis Khaan Golf Course · 4 тоглогч');
  // The playoff is not «2 дахь өдөр», it is the playoff.
  const playoff = CUP([...LEVEL_ROWS(), ['sPo', holes('h'), PLAYOFF]], PLAYOFF_MP);
  assert.equal(rowLine(playoff, 'live', t), 'Playoff · 1 матч явагдаж байна · 4 тоглогч');
  // A draw of singles has no sessions, so no day.
  assert.equal(rowLine(DRAW(), 'live', t), '1 матч явагдаж байна · 4 тоглогч');
  // Match play with nothing drawn yet reads as any other tournament does.
  assert.equal(rowLine(CUP([]), 'live', t), 'Chinggis Khaan Golf Course · 4 тоглогч');
});

test('to come, or over: its days, the course, the field', () => {
  assert.equal(rowLine(OPEN(), 'final', t), '8-р сарын 21–22 · Sky Resort Golf Club · 4 тоглогч');
  assert.equal(rowLine(OPEN(), 'upcoming', t), '8-р сарын 21–22 · Sky Resort Golf Club · 4 тоглогч');
  assert.equal(rowLine(CUP_LIVE(), 'final', t), '9-р сарын 5–6 · Chinggis Khaan Golf Course · 4 тоглогч');
  // Nobody in the field yet: no count, and no «0 тоглогч».
  const open: Tournament = { id: 'tn_soon', name: 'Autumn Classic', startDate: '2026-10-30', endDate: '2026-11-01', venue: 'Chinggis Khaan Golf Course', registerOpen: true };
  assert.equal(rowLine(open, 'upcoming', t), '10-р сарын 30 – 11-р сарын 1 · Chinggis Khaan Golf Course');
  // One day; a record with no day says where and who.
  assert.equal(rowLine({ ...open, endDate: '' }, 'upcoming', t), '10-р сарын 30 · Chinggis Khaan Golf Course');
  assert.equal(rowLine({ ...open, startDate: '', endDate: '' }, 'upcoming', t), 'Chinggis Khaan Golf Course');
  // A sheet-era record counts the lines it was saved with.
  assert.equal(rowLine(SHEET(), 'final', t), '9-р сарын 13–14 · Mt. Bogd Golf Club · 2 тоглогч');
});

test('the field is counted in people, and one of them is one', () => {
  // Three teams of two: six people, not nine entries.
  assert.equal(rowLine(SCRAMBLE(), 'final', t), '7-р сарын 11 · 6 тоглогч');
  const solo: Tournament = { id: 'tn_solo', startDate: '2026-07-11', sp: { players: { u_gan: { name: 'Ганболд Бат' } } } };
  assert.equal(rowLine(solo, 'upcoming', t), '7-р сарын 11 · 1 тоглогч');
});

test('the line in English', () => {
  setLang('en');
  try {
    assert.equal(rowLine(OPEN(), 'live', t, 'en'), 'Round 2 · Sky Resort Golf Club · 4 players');
    assert.equal(rowLine(CUP_LIVE(), 'live', t, 'en'), 'Day 1 · 1 match in play · 4 players');
    assert.equal(rowLine(CUP([['s3', holes('a')], ['s3', holes('b')]]), 'live', t, 'en'), 'Day 2 · 2 matches in play · 4 players');
    assert.equal(rowLine(OPEN(), 'final', t, 'en'), 'Aug 21–22 · Sky Resort Golf Club · 4 players');
    const solo: Tournament = { id: 'tn_solo', startDate: '2026-07-11', sp: { players: { u_gan: { name: 'Ганболд Бат' } } } };
    assert.equal(rowLine(solo, 'upcoming', t, 'en'), 'Jul 11 · 1 player');
  } finally {
    setLang('mn');
  }
});

// ---- Who leads, who won ----

test('a board being played: who leads, the member’s own name marked', () => {
  assert.deepEqual(rowResults(OPEN(), 'live', TEM, t), [{
    kind: 'board', caption: 'Тэргүүлж байна', division: null,
    names: [{ text: 'John Smith', mine: false }, { text: 'Тэмүүлэн Дорж', mine: true }],
    tied: null, score: '−3', tone: 'under',
  }]);
  // To anyone else, and to nobody, the same line with no name marked.
  for (const viewer of [GAN, NOBODY, null, undefined]) {
    const [line] = rowResults(OPEN(), 'live', viewer, t);
    assert.deepEqual(line.kind === 'board' && line.names.map(n => n.mine), [false, false]);
  }
});

test('a board that is over: the winner', () => {
  assert.deepEqual(rowResults(OPEN({ scores: ALL_IN() }), 'final', GAN, t), [{
    kind: 'board', caption: 'Ялагч', division: null, names: [{ text: 'Ганболд Бат', mine: true }], tied: null, score: '−5', tone: 'under',
  }]);
  // A sheet-era line carries no id: it is the member's by their name, in either order.
  assert.deepEqual(rowResults(SHEET(), 'final', GAN, t), [{
    kind: 'board', caption: 'Ялагч', division: null, names: [{ text: 'Бат Ганболд', mine: true }], tied: null, score: '−4', tone: 'under',
  }]);
});

test('level par is «E», over par is plain ink', () => {
  const even = OPEN({ rounds: 1, scores: { u_gan: { 1: card(0) }, u_tem: { 1: card(3) } } });
  const [line] = rowResults(even, 'final', null, t);
  assert.deepEqual([line.kind === 'board' && line.score, line.kind === 'board' && line.tone], ['E', 'even']);
  const over = OPEN({ rounds: 1, scores: { u_gan: { 1: card(2) }, u_tem: { 1: card(3) } } });
  const [worst] = rowResults(over, 'final', null, t);
  assert.deepEqual([worst.kind === 'board' && worst.score, worst.kind === 'board' && worst.tone], ['+2', 'over']);
});

test('more than two level in front are counted, teams as teams', () => {
  const three = OPEN({ rounds: 1, scores: { u_gan: { 1: card(-1) }, u_tem: { 1: card(-1) }, u_enkh: { 1: card(-1) }, p_guest: { 1: card(2) } } });
  assert.deepEqual(rowResults(three, 'live', GAN, t), [{
    kind: 'board', caption: 'Тэргүүлж байна', division: null, names: [], tied: '3 тоглогч тэнцсэн', score: '−1', tone: 'under',
  }]);
  assert.deepEqual(rowResults(SCRAMBLE(), 'live', GAN, t), [{
    kind: 'board', caption: 'Тэргүүлж байна', division: null, names: [], tied: '3 баг тэнцсэн', score: '−2', tone: 'under',
  }]);
});

test('in divisions: a line for each, the men first', () => {
  assert.deepEqual(rowResults(OPEN({ spDivisions: 'gender' }), 'live', ENKH, t), [
    {
      kind: 'board', caption: 'Тэргүүлж байна', division: 'Эр',
      names: [{ text: 'John Smith', mine: false }, { text: 'Тэмүүлэн Дорж', mine: false }], tied: null, score: '−3', tone: 'under',
    },
    { kind: 'board', caption: 'Тэргүүлж байна', division: 'Эм', names: [{ text: 'Энхжин Сараа', mine: true }], tied: null, score: '+4', tone: 'over' },
  ]);
});

test('Stableford: the points carry their word, in plain ink', () => {
  assert.deepEqual(rowResults(OPEN({ spScoring: 'stableford' }), 'live', null, t), [{
    kind: 'board', caption: 'Тэргүүлж байна', division: null, names: [{ text: 'Тэмүүлэн Дорж', mine: false }], tied: null, score: '75 оноо', tone: 'over',
  }]);
});

test('Stableford: no points yet is «0 оноо», and never «under»', () => {
  // The only card in the field so far: three over on the first hole.
  const first = { 1: PARS[1] + 3 };
  assert.deepEqual(rowResults(OPEN({ rounds: 1, spScoring: 'stableford', scores: { p_guest: { 1: first } } }), 'live', null, t), [{
    kind: 'board', caption: 'Тэргүүлж байна', division: null, names: [{ text: 'John Smith', mine: false }], tied: null, score: '0 оноо', tone: 'over',
  }]);
});

test('a cup: the two teams, the one behind told apart', () => {
  assert.deepEqual(rowResults(CUP_LIVE(), 'live', GAN, t), [{
    kind: 'cup', caption: 'Тэргүүлж байна',
    a: { name: 'ALTAI', points: '1.5', behind: false }, b: { name: 'WELLCOM', points: '0.5', behind: true }, note: null,
  }]);
  const over = CUP([['s1', wonBy('b')], ['s2', wonBy('b')], ['s3', wonBy('a')]]);
  assert.deepEqual(rowResults(over, 'final', null, t), [{
    kind: 'cup', caption: 'Ялагч',
    a: { name: 'ALTAI', points: '1', behind: true }, b: { name: 'WELLCOM', points: '2', behind: false }, note: null,
  }]);
});

test('a cup with nobody ahead says so, and a playoff’s winner is named', () => {
  // Level while it is played, and level with everything played: neither leads, neither has won.
  for (const state of ['live', 'final'] as const) {
    assert.deepEqual(rowResults(CUP(LEVEL_ROWS()), state, null, t), [{
      kind: 'cup', caption: 'Тэнцүү',
      a: { name: 'ALTAI', points: '1.5', behind: false }, b: { name: 'WELLCOM', points: '1.5', behind: false }, note: null,
    }]);
  }
  // The playoff still out: level.
  const playing = CUP([...LEVEL_ROWS(), ['sPo', holes('h'), PLAYOFF]], PLAYOFF_MP);
  assert.equal(rowResults(playing, 'live', null, t)[0].caption, 'Тэнцүү');
  // Settled on the first extra hole: the points stay as they are, and the line says who took it.
  const settled = CUP([...LEVEL_ROWS(), ['sPo', holes('h', 'h', 'h', 'b'), PLAYOFF]], PLAYOFF_MP);
  assert.deepEqual(rowResults(settled, 'final', null, t), [{
    kind: 'cup', caption: 'Ялагч',
    a: { name: 'ALTAI', points: '1.5', behind: true }, b: { name: 'WELLCOM', points: '1.5', behind: false },
    note: 'WELLCOM playoff-оор ялав',
  }]);
});

test('nothing to name: still to come, nobody with a score, a draw of singles', () => {
  assert.deepEqual(rowResults(OPEN(), 'upcoming', GAN, t), []);
  assert.deepEqual(rowResults(OPEN({ scores: {} }), 'live', GAN, t), []);
  assert.deepEqual(rowResults(DRAW(), 'live', GAN, t), []);
  assert.deepEqual(rowResults(CUP([]), 'live', GAN, t), []);
  assert.deepEqual(rowResults({ id: 'tn_bare' }, 'final', GAN, t), []);
});

// ---- The member's own place ----

const mine = (tn: Tournament, viewer: Parameters<typeof rowMine>[2], state: 'live' | 'upcoming' | 'final' = 'live') =>
  rowMine(tn, state, viewer, rowResults(tn, state, viewer, t), t);

test('the member’s own place on a board being played', () => {
  assert.deepEqual(mine(OPEN(), GAN), { pos: '3', name: 'Ганболд Бат', score: '−1', tone: 'under', thru: 'THRU 12' });
  // Not out in this round yet: the last round's card is in.
  assert.deepEqual(mine(OPEN(), ENKH), { pos: '4', name: 'Энхжин Сараа', score: '+4', tone: 'over', thru: 'F' });
  // In divisions: the place on their own board.
  assert.deepEqual(mine(OPEN({ spDivisions: 'gender' }), GAN), { pos: '3', name: 'Ганболд Бат', score: '−1', tone: 'under', thru: 'THRU 12' });
  // Points carry their word here too.
  assert.deepEqual(mine(OPEN({ spScoring: 'stableford' }), GAN), { pos: '2', name: 'Ганболд Бат', score: '74 оноо', tone: 'over', thru: 'THRU 12' });
  // A team's line is each member's.
  const scramble = SCRAMBLE();
  (scramble.sp!.scores as Record<string, unknown>)['u_gan+u_tem'] = { 1: card(1, 7) };
  assert.deepEqual(mine(scramble, TEM), { pos: '3', name: 'Ганболд / Тэмүүлэн', score: '+1', tone: 'over', thru: 'THRU 7' });
});

test('named in front on the line above: not shown twice', () => {
  // Тэмүүлэн is one of the two who lead.
  assert.equal(mine(OPEN(), TEM), null);
  assert.equal(mine(OPEN({ spDivisions: 'gender' }), ENKH), null);
  // Three level in front are counted and not named, so the member's own place is still told.
  const three = OPEN({ rounds: 1, scores: { u_gan: { 1: card(-1) }, u_tem: { 1: card(-1) }, u_enkh: { 1: card(-1, 15) } } });
  assert.deepEqual(mine(three, ENKH), { pos: 'T1', name: 'Энхжин Сараа', score: '−1', tone: 'under', thru: 'THRU 15' });
});

test('no place: the line says why, and not how far round it got', () => {
  assert.deepEqual(mine(OPEN({ cutAfterRound: 1, cutSize: 2 }), GAN), { pos: 'CUT', name: 'Ганболд Бат', score: '−1', tone: 'under', thru: null });
  const wd = OPEN({ players: { u_gan: { ...FIELD().u_gan, status: 'WD' } } });
  assert.deepEqual(mine(wd, GAN), { pos: 'WD', name: 'Ганболд Бат', score: '−1', tone: 'under', thru: null });
});

test('a line with no total has none written, in points too', () => {
  // Withdrew before a stroke was entered.
  const wd = OPEN({ spScoring: 'stableford', players: { u_gan: { ...FIELD().u_gan, status: 'WD' } }, scores: { u_tem: { 1: card(0) } } });
  assert.deepEqual(mine(wd, GAN), { pos: 'WD', name: 'Ганболд Бат', score: '–', tone: 'none', thru: null });
});

test('a sheet-era record left live: how far round is told only where the sheet said it in holes', () => {
  const sheet = (thru: string): Tournament => ({
    ...SHEET(), status: 'live',
    entries: [{ name: 'Бат Ганболд', total: -4, thru: 'F', status: '', rounds: [-4] }, { name: 'Дорж Тэмүүлэн', total: 0, thru, status: '', rounds: [0] }],
  });
  assert.deepEqual(mine(sheet('14'), TEM), { pos: '2', name: 'Дорж Тэмүүлэн', score: 'E', tone: 'even', thru: 'THRU 14' });
  assert.deepEqual(mine(sheet('F'), TEM), { pos: '2', name: 'Дорж Тэмүүлэн', score: 'E', tone: 'even', thru: 'F' });
  for (const odd of ['', '14*', 'back 9']) assert.equal(mine(sheet(odd), TEM)?.thru, null, odd);
});

test('no line of their own: not in the field, nothing against their name yet, not being played, match play', () => {
  assert.equal(mine(OPEN(), NOBODY), null);
  assert.equal(mine(OPEN(), null), null);
  assert.equal(mine(OPEN(), undefined), null);
  // In the field, and not a stroke played.
  assert.equal(mine(OPEN({ scores: { u_tem: { 1: card(0, 3) } } }), GAN), null);
  assert.equal(mine(OPEN({ scores: {} }), GAN), null);
  // Over, or still to come: the row is about the tournament.
  assert.equal(mine(OPEN({ scores: ALL_IN() }), TEM, 'final'), null);
  assert.equal(mine(OPEN(), GAN, 'upcoming'), null);
  // Match play has no board.
  assert.equal(mine(CUP_LIVE(), GAN), null);
  assert.equal(mine(DRAW(), GAN), null);
});

// ---- A row, and the list ----

test('a row: the name, the mark, where it opens', () => {
  const ctx = { viewer: GAN, t };
  assert.deepEqual(tournamentRow(OPEN(), 'live', ctx), {
    id: 'tn_open', path: '/tournament/tn_open', opens: 'app', name: 'UB Open', mark: 'live',
    line: '2-р тойрог · Sky Resort Golf Club · 4 тоглогч',
    results: [{
      kind: 'board', caption: 'Тэргүүлж байна', division: null,
      names: [{ text: 'John Smith', mine: false }, { text: 'Тэмүүлэн Дорж', mine: false }], tied: null, score: '−3', tone: 'under',
    }],
    mine: { pos: '3', name: 'Ганболд Бат', score: '−1', tone: 'under', thru: 'THRU 12' },
  });
  // One of the two in front is named there, and has no second line.
  const leading = tournamentRow(OPEN(), 'live', { viewer: TEM, t });
  assert.deepEqual([leading.results[0].kind === 'board' && leading.results[0].names.map(n => n.mine), leading.mine], [[false, true], null]);
  assert.equal(tournamentRow(OPEN({ scores: ALL_IN() }), 'final', ctx).mark, 'final');
  assert.equal(tournamentRow(OPEN(), 'upcoming', ctx).mark, 'soon');
  assert.equal(tournamentRow(OPEN({ registerOpen: true }), 'upcoming', ctx).mark, 'open');
  // Registration is a word for a tournament still to come: once it is played, it is «ШУУД».
  assert.equal(tournamentRow(OPEN({ registerOpen: true }), 'live', ctx).mark, 'live');
  // A record with no name is still a row; one whose id is not an id opens nothing.
  const odd = tournamentRow({ id: 'a/b', name: '  ' }, 'upcoming', ctx);
  assert.deepEqual([odd.name, odd.path, odd.opens, odd.line, odd.results, odd.mine], ['—', null, null, '', [], null]);
  // A board opens on the app's own page; a cup's page is still V1's.
  assert.deepEqual(
    [OPEN(), SCRAMBLE(), SHEET(), CUP_LIVE(), DRAW()].map(tn => tournamentRow(tn, 'live', ctx).opens),
    ['app', 'app', 'app', 'web', 'web'],
  );
});

test('the list: being played and to come, the soonest first; over, the latest first and by year', () => {
  const tn = (id: string, startDate: string, endDate = startDate, more: object = {}): Tournament => ({ id, name: id, startDate, endDate, ...more });
  const all = [
    tn('over-2025-spring', '2025-05-10', '2025-05-11'),
    tn('to-come-far', '2026-10-10', '2026-10-11'),
    tn('over-2026-july', '2026-07-11'),
    tn('on-since-21', '2026-08-21', '2026-08-23'),
    tn('over-2024', '2024-09-01'),
    tn('to-come-near', '2026-08-29'),
    tn('over-no-day', '', '', { status: 'final' }),
    tn('over-2026-may', '2026-05-08', '2026-05-09'),
    tn('over-2025-autumn', '2025-09-13', '2025-09-14'),
    tn('on-since-20', '2026-08-20', '2026-08-22'),
    // Began in one year and ended in the next: filed under the year of its last day.
    tn('over-new-year', '2025-12-31', '2026-01-01'),
  ];
  const feed = tournamentFeed(all, { viewer: GAN, t, now: day('2026-08-22') + 10 * HOUR });
  assert.deepEqual(feed.live.map(r => [r.id, r.mark]), [['on-since-20', 'live'], ['on-since-21', 'live']]);
  assert.deepEqual(feed.upcoming.map(r => [r.id, r.mark]), [['to-come-near', 'soon'], ['to-come-far', 'soon']]);
  assert.deepEqual(feed.past.map(g => [g.year, g.count, g.rows?.map(r => r.id)]), [
    ['2026', 3, ['over-2026-july', 'over-2026-may', 'over-new-year']],
    ['2025', 2, ['over-2025-autumn', 'over-2025-spring']],
    ['2024', 1, ['over-2024']],
    [null, 1, ['over-no-day']],
  ]);
  assert.equal(feed.pastCount, 7);
  assert.ok(feed.past.every(g => g.rows?.every(r => r.mark === 'final')));
});

test('a year that is folded away is counted, and its rows are not worked out', () => {
  // Each record says when its cards are read: a row cannot be made without reading them.
  const read: string[] = [];
  const over = (id: string, startDate: string): Tournament => {
    const tn: Tournament = { id, name: id, startDate, status: 'final', format: 'stroke', course: 'sky', par: 72, rounds: 1 };
    Object.defineProperty(tn, 'sp', { enumerable: true, get: () => { read.push(id); return { players: FIELD(), scores: { u_gan: { 1: card(-1) } } }; } });
    return tn;
  };
  const all = [over('a-2026', '2026-07-11'), over('b-2026', '2026-05-08'), over('c-2025', '2025-09-13'), over('d-2024', '2024-09-01'), over('e-none', '')];
  const ctx = { viewer: GAN, t, now: day('2026-08-22') };
  const asked: [string | null, number][] = [];
  // As the screen has it before anything is touched: the latest year open, the rest folded.
  const feed = tournamentFeed(all, { ...ctx, opened: (year, i) => { asked.push([year, i]); return i === 0; } });
  assert.deepEqual(asked, [['2026', 0], ['2025', 1], ['2024', 2], [null, 3]]);
  assert.deepEqual(feed.past.map(g => [g.year, g.count, g.rows?.map(r => r.id) ?? null]), [
    ['2026', 2, ['a-2026', 'b-2026']], ['2025', 1, null], ['2024', 1, null], [null, 1, null],
  ]);
  assert.equal(feed.pastCount, 5);
  assert.deepEqual([...new Set(read)], ['a-2026', 'b-2026']);
  // The member opens 2024 and the undated ones, and folds 2026 away.
  read.length = 0;
  const turned = tournamentFeed(all, { ...ctx, opened: (year) => year === '2024' || year === null });
  assert.deepEqual(turned.past.map(g => [g.year, g.count, g.rows?.map(r => r.results[0].kind === 'board' && r.results[0].score) ?? null]), [
    ['2026', 2, null], ['2025', 1, null], ['2024', 1, ['−1']], [null, 1, ['−1']],
  ]);
  assert.deepEqual([...new Set(read)], ['d-2024', 'e-none']);
  // Nobody asked: every year is worked out.
  read.length = 0;
  assert.ok(tournamentFeed(all, ctx).past.every(g => g.rows?.length === g.count));
  assert.equal(new Set(read).size, 5);
});

test('the list moves with the clock, and with what an admin pinned', () => {
  const open = OPEN();
  const at = (when: number) => { const f = tournamentFeed([open], { viewer: null, t, now: when }); return [f.live.length, f.upcoming.length, f.pastCount]; };
  assert.deepEqual(at(day('2026-08-21') - 1), [0, 1, 0]);
  assert.deepEqual(at(day('2026-08-21')), [1, 0, 0]);
  assert.deepEqual(at(day('2026-08-22') + 24 * HOUR), [0, 0, 1]);
  // Every card in on the first afternoon: over, whatever the calendar says.
  const done = tournamentFeed([OPEN({ scores: ALL_IN() })], { viewer: GAN, t, now: day('2026-08-21') + 15 * HOUR });
  assert.deepEqual(done.past.map(g => [g.year, g.rows?.map(r => [r.mark, r.results[0].caption, r.mine])]), [['2026', [['final', 'Ялагч', null]]]]);
  // Pinned live long after its days: still on the course.
  const pinned = tournamentFeed([{ ...SHEET(), status: 'live' }], { viewer: null, t, now: day('2026-08-21') });
  assert.deepEqual(pinned.live.map(r => r.id), ['tn_sheet']);
  // Nothing at all.
  assert.deepEqual(tournamentFeed([], { viewer: null, t }), { live: [], upcoming: [], past: [], pastCount: 0 });
});

test('the list in English', () => {
  setLang('en');
  try {
    const feed = tournamentFeed([OPEN(), CUP_LIVE()], { viewer: GAN, t, lang: 'en', now: day('2026-08-22') + 10 * HOUR });
    assert.equal(feed.live[0].line, 'Round 2 · Sky Resort Golf Club · 4 players');
    assert.equal(feed.live[0].results[0].caption, 'Leading');
    assert.deepEqual(feed.live[0].mine, { pos: '3', name: 'Ганболд Бат', score: '−1', tone: 'under', thru: 'THRU 12' });
    assert.equal(feed.upcoming[0].line, 'Sep 5–6 · Chinggis Khaan Golf Course · 4 players');
    const three = OPEN({ rounds: 1, spScoring: 'stableford', scores: { u_gan: { 1: card(0) }, u_tem: { 1: card(4) }, u_enkh: { 1: card(12) }, p_guest: { 1: card(-8) } } });
    assert.deepEqual(rowResults(three, 'final', null, t).map(r => r.kind === 'board' && [r.tied, r.score]), [['4 players tied', '44 pts']]);
    const settled = CUP([...LEVEL_ROWS(), ['sPo', holes('h', 'h', 'h', 'a'), PLAYOFF]], PLAYOFF_MP);
    assert.deepEqual(rowResults(settled, 'final', null, t).map(r => r.kind === 'cup' && [r.caption, r.note]), [['Winner', 'ALTAI won the playoff']]);
    assert.equal(rowResults(CUP(LEVEL_ROWS()), 'final', null, t)[0].caption, 'Level');
  } finally {
    setLang('mn');
  }
});
