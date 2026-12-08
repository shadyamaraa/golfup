// The tournaments the shared tournament rules are checked on, and the members
// who look at them: every shape of record a list or a page can be handed.
// Stand-ins made here — nothing is read from a database. Used by
// scripts/test-tournament-list.mjs and scripts/test-tournament-page.mjs.

import { SP_HOLES } from '../packages/core/src/strokeplay.js';
import { HALVED } from '../packages/core/src/matchplay.js';
import { coursePars } from '../packages/core/src/courses.js';
import { ARCHIVE_AFTER_MS } from '../packages/core/src/game-time.js';

// ---- The members who look at the list ----

export const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
export const TEM = { id: 'u_tem', firstName: 'Дорж', lastName: 'Тэмүүлэн', name: 'Тэмүүлэн Дорж' };
export const ENKH = { id: 'u_enkh', firstName: 'Сараа', lastName: 'Энхжин', name: 'Энхжин Сараа' };
export const SMITH = { id: 'u_smith', firstName: 'John', lastName: 'Smith', name: 'John Smith' };
// Another member altogether, whose name is made of the same two words as Ганболд Бат's.
export const NAMESAKE = { id: 'u_other', firstName: 'Ганболд', lastName: 'Бат', name: 'Бат Ганболд' };
// A member who plays in none of them.
export const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };

// ---- The tournaments ----

export const HOUR = 3600000;
export const DAY = 86400000;
export const day = (s) => new Date(`${s}T00:00:00`).getTime();
export const PARS = coursePars('sky');

// A card on Sky Resort: par on every hole as far as `upto`, the first |toPar|
// holes one stroke under it, or over.
export const card = (toPar = 0, upto = SP_HOLES) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));

export const FIELD = () => ({
  u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male' },
  u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male' },
  u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female' },
  p_guest: { name: 'John Smith' }   // typed in by hand: no member behind the line
});

// The first round is in and the second is on the course: Тэмүүлэн and the
// guest are level at −3 after nine, Ганболд is −1 after twelve, Энхжин (+4)
// is not out yet.
export const ON_COURSE = () => ({
  u_gan: { 1: card(-2), 2: card(1, 12) },
  u_tem: { 1: card(-3), 2: card(0, 9) },
  u_enkh: { 1: card(4) },
  p_guest: { 1: card(-3), 2: card(0, 9) }
});

// Every card of both rounds: Ганболд wins it at −5.
export const ALL_IN = () => ({
  u_gan: { 1: card(-2), 2: card(-3) },
  u_tem: { 1: card(-3), 2: card(0) },
  u_enkh: { 1: card(4), 2: card(2) },
  p_guest: { 1: card(-3), 2: card(1) }
});

// Stroke play over two rounds at Sky Resort, 21 and 22 August 2026.
export function OPEN({ scores = ON_COURSE(), players = {}, ...extra } = {}) {
  return {
    id: 't_open', name: 'UB Open', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
    par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22',
    ...extra,
    sp: { players: { ...FIELD(), ...players }, scores }
  };
}

// One ball a team, two to a team; the teams stand in the roster beside their
// members. The second team is three holes from home.
export const SCRAMBLE = () => ({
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
export const FOURBALL = () => ({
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
export const SHEET = (extra = {}) => ({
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
export const holes = (...results) => Object.fromEntries(results.map((r, i) => [i + 1, r]));
export const wonBy = (k) => holes(...Array(10).fill(k));           // ten holes in a row: 10 & 8
export const allHalved = () => holes(...Array(18).fill(HALVED));

export const SESSIONS = () => ({
  s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00' },
  s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL', startTime: '13:00' },
  s3: { id: 's3', day: 2, number: 1, format: 'SINGLES', startTime: '08:00' }
});
export const PLAYOFF_SESSION = () => ({ id: 'sPo', day: 2, number: 2, format: 'FOURSOMES', startTime: '', playoff: true, holeList: [1, 8, 9] });
export const PLAYOFF = { playoff: true, holeList: [1, 8, 9], totalHoles: 3, format: 'FOURSOMES' };

// A cup in two teams over two days, 5 and 6 September 2026. `rows` is one
// [session, holes, more] for each match, numbered as they come.
export function CUP(rows, mp = {}, extra = {}) {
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
export const CUP_LIVE = () => CUP([
  ['s1', wonBy('a')], ['s1', allHalved()], ['s2', holes('a', HALVED, HALVED)], ['s2', {}], ['s3', {}], ['s3', {}]
]);
// Lunch on the first day: the morning is done, nobody is out.
export const CUP_BETWEEN = () => CUP([['s1', wonBy('a')], ['s1', wonBy('b')], ['s2', {}], ['s3', {}]]);
// Play stopped for a while.
export const CUP_STOPPED = () => CUP([['s1', wonBy('a')], ['s2', holes('b'), { stateOverride: 'SUSPENDED' }], ['s3', {}]]);
// Over: Wellcom 2.5, Altai 1.5.
export const CUP_OVER = () => CUP([['s1', wonBy('a')], ['s2', wonBy('b')], ['s3', wonBy('b')], ['s3', allHalved()]]);
// Everything played and the two are level: a playoff is owed.
export const LEVEL_ROWS = () => [['s1', wonBy('a')], ['s2', wonBy('b')], ['s3', allHalved()]];
export const CUP_LEVEL = () => CUP(LEVEL_ROWS());
// The playoff is out on its first hole.
export const CUP_PLAYING_OFF = () => CUP([...LEVEL_ROWS(), ['sPo', holes(HALVED), PLAYOFF]],
  { sessions: { ...SESSIONS(), sPo: PLAYOFF_SESSION() } });
// Wellcom took it on the first extra hole.
export const CUP_PLAYED_OFF = () => CUP([...LEVEL_ROWS(), ['sPo', holes(HALVED, HALVED, HALVED, 'b'), PLAYOFF]],
  { sessions: { ...SESSIONS(), sPo: PLAYOFF_SESSION() } });
// Set up, nothing drawn.
export const CUP_EMPTY = () => CUP([]);
// A cup with nothing filled in but one match.
export const CUP_BARE = () => ({ id: 't_bare', format: 'ryder', startDate: '2026-09-05', mp: { matches: { m1: { id: 'm1', holes: wonBy('a') } } } });
// A record from before 'ryder' was a format of its own: 'match', with teams.
export const CUP_OLD = () => ({ ...CUP_LIVE(), id: 't_old', format: 'match' });

// A plain draw of singles: no teams, no sessions.
export const DRAW = () => ({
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
export const ZOO = [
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
export const momentsOf = (tn) => {
  const first = day(tn.startDate || '2026-08-21');
  const last = day(tn.endDate || tn.startDate || '2026-08-21');
  return [
    first - 1, first, first + 15 * HOUR, last + DAY - 1, last + DAY,
    last + DAY + ARCHIVE_AFTER_MS - 1, last + ARCHIVE_AFTER_MS, last + ARCHIVE_AFTER_MS + 1,
    day('2020-01-01'), day('2026-08-22') + 10 * HOUR, day('2030-01-01')
  ];
};
export const stamp = (ms) => new Date(ms).toISOString();
