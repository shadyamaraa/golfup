import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import { tournamentRules } from '@ubgolf/core/format-rules';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import {
  BOARD, LONG_NAME, boardTab, boardType, cardAsk, cardOver, cardPath, cardRoute, infoTab, mayScore, pageHead, resultsPath, resultsRoute,
  resultsStage, scheduleTab, scoreAsk, scoreRoute, sheetPath, shortLines, sponsorsOf, underBoard,
  type BoardAsk, type BoardRow, type BoardTab, type CutRow, type PageViewer, type Scoreboard, type TeamSide,
} from '../src/play/tournament-model.ts';

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const HOUR = 3600000;
const MIN = 60000;

// The members who look at the page.
const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const TEM = { id: 'u_tem', firstName: 'Дорж', lastName: 'Тэмүүлэн', name: 'Тэмүүлэн Дорж' };
const ENKH = { id: 'u_enkh', firstName: 'Сараа', lastName: 'Энхжин', name: 'Энхжин Сараа' };
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };

// A card on Sky Resort: par on every hole as far as `upto`, the first |toPar|
// holes one stroke under it, or over.
const PARS = coursePars('sky') as Record<number, number>;
const card = (toPar = 0, upto = 18) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));

type Roster = Record<string, Record<string, unknown>>;
const FIELD = (): Roster => ({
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
const R1 = day('2026-08-21');
const R2 = day('2026-08-22');
type Sp = { players: Roster; scores: Record<string, unknown>; groups?: Record<string, Record<string, Record<string, unknown>>> };
const OPEN = ({ scores = ON_COURSE(), players = {}, ...extra }: { scores?: object; players?: Roster; [k: string]: unknown } = {}): Tournament & { sp: Sp } => ({
  id: 'tn_open', name: 'UB Open', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22',
  ...extra,
  sp: { players: { ...FIELD(), ...players }, scores: scores as Record<string, unknown> },
});
// The same with both rounds drawn: two flights a round, the second round's off two tees.
function DRAWN(extra: Parameters<typeof OPEN>[0] = {}) {
  const tn = OPEN(extra);
  const groups: NonNullable<Sp['groups']> = {
    1: {
      g_1_a: { number: 1, teeTime: '08:00', players: { u_gan: true, u_tem: true } },
      g_1_b: { number: 2, teeTime: '08:10', players: { u_enkh: true, p_guest: true } },
    },
    2: {
      g_2_b: { number: 2, teeTime: '09:10', startHole: 1, players: { u_gan: true, u_tem: true } },
      g_2_a: { number: 1, teeTime: '09:00', startHole: 10, players: { u_enkh: true, p_guest: true } },
    },
  };
  tn.sp.groups = groups;
  for (const [round, flights] of Object.entries(groups)) {
    for (const [gid, g] of Object.entries(flights)) {
      for (const pid of Object.keys(g.players as object)) {
        const p = tn.sp.players[pid];
        tn.sp.players[pid] = { ...p, groups: { ...(p.groups as object), [round]: gid } };
      }
    }
  }
  return tn;
}
// A field of eight over two rounds, for the cut and for who moved. The first
// round: A −4, B and C −2, D and E level, F +1, G +3, H +5.
const EIGHT = (r2: Record<string, number | [number, number]> = {}, extra: Record<string, unknown> = {}): Tournament => {
  const r1: Record<string, number> = { a: -4, b: -2, c: -2, d: 0, e: 0, f: 1, g: 3, h: 5 };
  const players: Roster = {};
  const scores: Record<string, unknown> = {};
  for (const k of Object.keys(r1)) {
    players[`u_${k}`] = { name: `Player ${k.toUpperCase()}`, userId: `u_${k}`, hcp: 10 };
    const second = r2[k];
    scores[`u_${k}`] = { 1: card(r1[k]), ...(second === undefined ? {} : { 2: Array.isArray(second) ? card(second[0], second[1]) : card(second) }) };
  }
  return {
    id: 'tn_eight', name: 'Club Championship', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
    par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22', ...extra, sp: { players, scores },
  };
};
const CUT = { cutAfterRound: 1, cutSize: 3 };
// The cut made: only the three who made it are out in the second round.
const CUT_MADE = () => EIGHT({ a: [1, 9], b: [-3, 9], c: [0, 6] }, CUT);
// Teams of two with one ball each, on 11 July 2026.
const SCRAMBLE = (extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_scr', name: 'Scramble Day', format: 'scramble', course: 'sky', par: 72, rounds: 1, spTeamSize: 2,
  startDate: '2026-07-11',
  ...extra,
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
// Match play in two teams, 5 and 6 September 2026. `mp`: what a test puts in place of the cup's own teams, sessions or matches.
const CUP = ({ mp = {}, ...extra }: { mp?: Record<string, unknown>; [k: string]: unknown } = {}): Tournament => ({
  id: 'tn_cup', name: 'M Cup', format: 'ryder', venue: 'Chinggis Khaan Golf Course',
  startDate: '2026-09-05', endDate: '2026-09-06',
  ...extra,
  mp: {
    teams: { a: { name: 'Altai Holding', short: 'ALTAI' }, b: { name: 'Wellcom', short: 'WELLCOM' } },
    roster: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan', teamId: 'a' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', teamId: 'b' } },
    sessions: { s1: { id: 's1', day: 1, number: 1, format: 'SINGLES' } },
    matches: { m1: { id: 'm1', sessionId: 's1', number: 1, holes: { 1: 'a', 2: 'h' } } },
    ...mp,
  },
});
// A draw of one against one, with no teams and no sessions, on the same two days.
const DRAW = (extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_draw', name: 'Match Play Championship', format: 'match', venue: 'Chinggis Khaan Golf Course',
  startDate: '2026-09-05', endDate: '2026-09-06',
  ...extra,
  mp: {
    roster: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' } },
    matches: { m1: { id: 'm1', number: 1, players: { a: ['u_gan'], b: ['u_tem'] }, holes: { 1: 'a', 2: 'h' } } },
  },
});
// A match as its holes decide it: one side takes the first ten of eighteen, 10 & 8; or every hole is shared, and so is the point.
const TAKEN = (side: 'a' | 'b') => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, side]));
const SHARED = () => Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, 'h']));
// A cup's day: its first, at ten in the morning.
const CUP_DAY = day('2026-09-05') + 10 * HOUR;
// A record from before scores were kept in the app.
const SHEET = (): Tournament => ({
  id: 'tn_sheet', name: 'Autumn Cup 2025', venue: 'Mt. Bogd Golf Club', startDate: '2025-09-13', endDate: '2025-09-14',
  entries: [
    { name: 'Бат Ганболд', total: -4, thru: 'F', status: '', rounds: [-2, -2] },
    { name: 'Дорж Тэмүүлэн', total: 0, thru: '14', status: '', rounds: [0, 0] },
    { name: 'Сараа Энхжин', total: 3, thru: 'F', status: 'WD', rounds: [3] },
  ],
});
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const SVG = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=';

// A row as one line: the place and how it moved, the name and what marks it
// — the member's own, in first place, out of it — with what stands under it,
// the rounds where the table has columns for them, the total, how far round.
const moved = (m: BoardRow['move']) => (!m ? '' : m.dir === 'same' ? ' =' : ` ${m.dir === 'up' ? '▲' : '▼'}${m.n}`);
const line = (r: BoardRow | CutRow): string => (r.kind === 'cut' ? `—— ${r.left} · ${r.right}` : [
  `${r.pos}${moved(r.move)}`,
  `${r.name}${r.mine ? ' [ТА]' : ''}${r.first ? ' [1]' : ''}${r.out ? ' [out]' : ''}${r.sub ? ` (${r.sub})` : ''}`,
  ...(r.rounds.length ? [r.rounds.map(c => c.text || '·').join(' ')] : []),
  r.total.text,
  r.thru,
].join(' | '));
const lines = (b: BoardTab, table = 0) => b.tables[table].rows.map(line);
const rowsOf = (b: BoardTab, table = 0) => b.tables[table].rows.filter((r): r is BoardRow => r.kind === 'row');
const board = (tn: Tournament, ask: Partial<BoardAsk> & { now: number }) => boardTab(tn, { viewer: GAN, limit: 20, t, ...ask });
// Score entry in the app (10): opened by a flight, by a card, or — the member's own way to it — by both.
const entry = (id: string, round: number, to: { gid?: string; pid?: string }) => ({ pathname: '/tournament-score/[id]', params: { id, round: String(round), ...to } });
// A card's page in the app, as a line of the board leads to it.
const cardOf = (id: string, pid: string) => ({ pathname: '/play/card/[id]', params: { id, pid } });

// ---- Where the links lead ----

test('a card is a page of the app’s, opened by the tournament and the key, with the round and the reading it was opened in', () => {
  assert.deepEqual(cardRoute('tn_open', 'u_gan'), { pathname: '/play/card/[id]', params: { id: 'tn_open', pid: 'u_gan' } });
  assert.deepEqual(cardRoute('tn_open', 'u_gan', { round: 2 }), { pathname: '/play/card/[id]', params: { id: 'tn_open', pid: 'u_gan', round: '2' } });
  assert.deepEqual(cardRoute('tn_open', 'u_gan', { net: true }), { pathname: '/play/card/[id]', params: { id: 'tn_open', pid: 'u_gan', net: '1' } });
  assert.deepEqual(cardRoute('tn_open', 'u_gan', { round: 1, net: true }), { pathname: '/play/card/[id]', params: { id: 'tn_open', pid: 'u_gan', round: '1', net: '1' } });
  // The key is a word of the address and never a part of its path: a pair's, and one no address of V1's could hold, stand there as they are.
  for (const key of ['u_gan+u_tem', 'x y', 'a/b', '../admin', 'ү_gan', 'u?x=1&net=1', 'x'.repeat(768)]) {
    assert.deepEqual(cardRoute('tn_open', key)?.params, { id: 'tn_open', pid: key }, key);
  }
  // A round that is none is not asked for, and the card opens on its own.
  for (const round of [0, -1, 1.5, 100, NaN, Infinity, null, undefined]) {
    assert.deepEqual(cardRoute('tn_open', 'u_gan', { round })?.params, { id: 'tn_open', pid: 'u_gan' }, String(round));
  }
  assert.deepEqual(cardRoute('tn_open', 'u_gan', { round: 99 })?.params, { id: 'tn_open', pid: 'u_gan', round: '99' });
  // Nothing to open a card by: no key, one longer than the database holds, a tournament whose id could lead to another page.
  for (const key of ['', 'x'.repeat(769), 7, null, undefined, {}, ['u_gan']]) assert.equal(cardRoute('tn_open', key), null, String(key));
  for (const id of ['', 'a/b', '../admin', 'tn 1', 'tn?x=1', 'tn+1', 'constructor', '__proto__', 'x'.repeat(81), null, undefined, 7]) {
    assert.equal(cardRoute(id, 'u_gan'), null, String(id));
  }
});

test('a card’s address is read back as it was written, and what it cannot be is left out', () => {
  assert.deepEqual(cardAsk({ id: 'tn_open', pid: 'u_gan' }), { id: 'tn_open', pid: 'u_gan', round: null, net: false });
  assert.deepEqual(cardAsk({ id: 'tn_open', pid: 'u_gan+u_tem', round: '2', net: '1' }), { id: 'tn_open', pid: 'u_gan+u_tem', round: 2, net: true });
  // Every address the app writes is read back the same.
  for (const [key, ask] of [['u_gan', {}], ['x y', { round: 9 }], ['a/b', { net: true }], ['u_gan+u_tem', { round: 99, net: true }]] as const) {
    const route = cardRoute('tn_open', key, ask)!;
    assert.deepEqual(cardAsk(route.params), { id: 'tn_open', pid: key, round: 'round' in ask ? ask.round : null, net: 'net' in ask }, key);
  }
  // A round that is none, and a reading that is not the one the app writes: the card opens on its own round, read as the board is by itself.
  for (const round of ['0', '00', '01', '100', '-1', '1.5', '2x', ' 2', '', 'all', 2, null, undefined, ['2']]) {
    assert.deepEqual(cardAsk({ id: 'tn_open', pid: 'u_gan', round }), { id: 'tn_open', pid: 'u_gan', round: null, net: false }, String(round));
  }
  for (const net of ['0', 'true', 'yes', '', 1, true, null, undefined, ['1']]) {
    assert.equal(cardAsk({ id: 'tn_open', pid: 'u_gan', net })?.net, false, String(net));
  }
  // Nobody named, or no tournament: nothing is asked of the database.
  for (const pid of ['', 'x'.repeat(769), 7, null, undefined, {}, ['u_gan']]) assert.equal(cardAsk({ id: 'tn_open', pid }), null, String(pid));
  for (const id of ['', 'a/b', '../admin', 'tn 1', 'constructor', '__proto__', 'x'.repeat(81), null, undefined, 7, ['tn_open']]) {
    assert.equal(cardAsk({ id, pid: 'u_gan' }), null, String(id));
  }
  assert.equal(cardAsk({}), null);
});

test('a shared card’s link leads to the player’s card on the site, a flight’s sheet to print to its page there, the results to theirs', () => {
  assert.equal(cardPath('tn_open', 'u_gan'), '/spcard/tn_open/u_gan');
  assert.equal(cardPath('tn_open', 'p_1765000000000_ab3d'), '/spcard/tn_open/p_1765000000000_ab3d');
  assert.equal(cardPath('tn_scr', 'u_gan+u_tem'), '/spcard/tn_scr/u_gan+u_tem');
  assert.equal(cardPath('tn_open', '-Nabc_DEF-123'), '/spcard/tn_open/-Nabc_DEF-123');
  assert.equal(sheetPath('tn_open', 2, 'g_2_b'), '/spsheet/tn_open/2/g_2_b');
  assert.equal(resultsPath('tn_open'), '/tnresult/tn_open');
  // The results have a page of their own in the app; the site's is where a shared result's link leads.
  assert.deepEqual(resultsRoute('tn_open'), { pathname: '/play/results/[id]', params: { id: 'tn_open' } });
});

test('score entry’s address: a round’s strokes, asked for by a flight, by a card or by both — and read back as it was made', () => {
  assert.deepEqual(scoreRoute('tn_open', { round: 2, gid: 'g_2_b' }), { pathname: '/tournament-score/[id]', params: { id: 'tn_open', round: '2', gid: 'g_2_b' } });
  assert.deepEqual(scoreRoute('tn_open', { round: 1, pid: 'u_gan' }), { pathname: '/tournament-score/[id]', params: { id: 'tn_open', round: '1', pid: 'u_gan' } });
  assert.deepEqual(scoreRoute('tn_open', { round: 2, gid: 'g_2_b', pid: 'u_gan' }), entry('tn_open', 2, { gid: 'g_2_b', pid: 'u_gan' }));
  // What is not there is left out of the address, not written as an empty word.
  assert.deepEqual(Object.keys(scoreRoute('tn_open', { round: 2, gid: null, pid: 'u_gan' })!.params).sort(), ['id', 'pid', 'round']);
  assert.deepEqual(Object.keys(scoreRoute('tn_open', { round: 2, gid: 'g', pid: '' })!.params).sort(), ['gid', 'id', 'round']);
  // The app's own pages only ever compare a key with the ones the record has: any word may be one.
  assert.deepEqual(scoreRoute('tn_open', { round: 1, gid: 'g 1/x', pid: 'u_gan+u_tem' }), entry('tn_open', 1, { gid: 'g 1/x', pid: 'u_gan+u_tem' }));
  // Nothing to open it by: no flight and no card, a round that is none, a tournament whose id could lead elsewhere.
  assert.equal(scoreRoute('tn_open', { round: 1 }), null);
  assert.equal(scoreRoute('tn_open', { round: 1, gid: '', pid: null }), null);
  assert.equal(scoreRoute('tn_open', { round: 1, gid: 7, pid: ['u_gan'] }), null);
  assert.equal(scoreRoute('tn_open', { round: 1, gid: 'x'.repeat(201) }), null);
  assert.ok(scoreRoute('tn_open', { round: 1, gid: 'x'.repeat(200) }));
  for (const round of [0, -1, 1.5, NaN, Infinity, 100, '1', null, undefined]) assert.equal(scoreRoute('tn_open', { round, gid: 'g' }), null, String(round));
  assert.ok(scoreRoute('tn_open', { round: 99, gid: 'g' }));
  for (const id of ['', 'a/b', '../admin', 'tn 1', 'constructor', '__proto__', 'x'.repeat(81), null, undefined, 7]) assert.equal(scoreRoute(id, { round: 1, gid: 'g' }), null, String(id));

  assert.deepEqual(scoreAsk({ id: 'tn_open', round: '2', gid: 'g_2_b' }), { id: 'tn_open', round: 2, gid: 'g_2_b', pid: null });
  assert.deepEqual(scoreAsk({ id: 'tn_open', round: '1', pid: 'u_gan' }), { id: 'tn_open', round: 1, gid: null, pid: 'u_gan' });
  assert.deepEqual(scoreAsk({ id: ' tn_open ', round: '12', gid: 'g 1/x', pid: 'x y' }), { id: 'tn_open', round: 12, gid: 'g 1/x', pid: 'x y' });
  assert.equal(scoreAsk({ id: 'tn_open', round: '1' }), null, 'neither a flight nor a card');
  assert.equal(scoreAsk({ id: 'tn_open', round: '1', gid: '', pid: '' }), null);
  assert.deepEqual(scoreAsk({ id: 'tn_open', round: '1', gid: ['g'], pid: 'u_gan' }), { id: 'tn_open', round: 1, gid: null, pid: 'u_gan' }, 'a flight that is no word is no flight');
  for (const id of ['a/b', '__proto__', 'toString', '', undefined, ['tn_open']]) assert.equal(scoreAsk({ id, round: '1', gid: 'g' }), null, String(id));
  for (const round of ['0', '01', '1.5', '-1', 'abc', '', '100', ' 1', undefined, 1, ['1']]) assert.equal(scoreAsk({ id: 'tn_open', round, gid: 'g' }), null, String(round));
  // What a page makes, score entry reads back.
  for (const to of [{ gid: 'g_2_b' }, { pid: 'u_gan' }, { gid: 'g 1/x', pid: 'u_gan+u_tem' }]) {
    assert.deepEqual(scoreAsk(scoreRoute('tn_open', { round: 2, ...to })!.params), { id: 'tn_open', round: 2, gid: null, pid: null, ...to });
  }
});

test('a card over the tabs, as score entry opens it: another page, the same ask', () => {
  const route = cardRoute('tn_open', 'u_gan', { round: 2, net: true })!;
  const over = cardOver(route);
  assert.deepEqual(over, { pathname: '/tournament-card/[id]', params: { id: 'tn_open', pid: 'u_gan', round: '2', net: '1' } });
  assert.deepEqual(cardAsk(over.params), cardAsk(route.params));
  assert.deepEqual(cardOver(cardRoute('tn_open', 'u_gan')!), { pathname: '/tournament-card/[id]', params: { id: 'tn_open', pid: 'u_gan' } });
});

test('nothing but a key goes into an address', () => {
  const noKey = ['', ' ', 'a/b', '../admin', 'u gan', ' u_gan', 'u?x=1', 'u#top', 'u%2Fx', 'u.gan', 'ү_gan', 'x'.repeat(201), 7, null, undefined, {}, ['u_gan']];
  for (const key of noKey) {
    assert.equal(cardPath('tn_open', key), null, String(key));
    assert.equal(sheetPath('tn_open', 1, key), null, String(key));
  }
  assert.equal(cardPath('tn_open', 'x'.repeat(200)), `/spcard/tn_open/${'x'.repeat(200)}`);
  for (const round of [0, -1, 1.5, NaN, Infinity]) assert.equal(sheetPath('tn_open', round, 'g_1_a'), null, String(round));
  // Nor does a tournament whose id could lead to another page.
  for (const id of ['', 'a/b', '../admin', 'tn 1', 'tn?x=1', 'tn+1', 'constructor', '__proto__', 'x'.repeat(81), null, undefined, 7]) {
    assert.equal(cardPath(id, 'u_gan'), null, String(id));
    assert.equal(sheetPath(id, 1, 'g_1_a'), null, String(id));
    assert.equal(resultsPath(id), null, String(id));
    assert.equal(resultsRoute(id), null, String(id));
  }
});

// ---- The head ----

test('the head while it is played: the mark, the round, the name, where, the days and the format', () => {
  assert.deepEqual(pageHead(OPEN({ city: 'Улаанбаатар' }), { now: R2 + 10 * HOUR, t }), {
    state: 'live', kind: 'board', mark: 'live', status: 'R2 · Явагдаж байна', name: 'UB Open',
    where: 'Sky Resort Golf Club · Улаанбаатар', facts: '8-р сарын 21–22 · Stroke play · 36 нүх',
    logo: null, scoreboard: null, tabs: ['board', 'schedule', 'info'],
  });
  // Nobody out in the second round yet: the first.
  assert.equal(pageHead(OPEN({ scores: { u_gan: { 1: card(0, 3) } } }), { now: R1 + 10 * HOUR, t }).status, 'R1 · Явагдаж байна');
  // One round has no number to tell.
  const oneDay = pageHead(OPEN({ rounds: 1, endDate: '', scores: { u_gan: { 1: card(0, 3) } } }), { now: R1 + 10 * HOUR, t });
  assert.equal(oneDay.status, 'Явагдаж байна');
  assert.equal(oneDay.facts, '8-р сарын 21 · Stroke play · 18 нүх');
});

test('the head before and after: no round, and the mark says which', () => {
  const soon = pageHead(OPEN({ scores: {} }), { now: R1 - 40 * HOUR, t });
  assert.deepEqual([soon.state, soon.mark, soon.status], ['upcoming', 'soon', null]);
  const open = pageHead(OPEN({ scores: {}, registerOpen: true }), { now: R1 - 40 * HOUR, t });
  assert.deepEqual([open.state, open.mark, open.status], ['upcoming', 'open', null]);
  // Registration left open on a tournament that has started says nothing of it.
  assert.equal(pageHead(OPEN({ registerOpen: true }), { now: R2 + 10 * HOUR, t }).mark, 'live');
  const over = pageHead(OPEN({ scores: ALL_IN() }), { now: R2 + 20 * HOUR, t });
  assert.deepEqual([over.state, over.mark, over.status], ['final', 'final', null]);
  assert.equal(pageHead(OPEN({ scores: ALL_IN(), registerOpen: true }), { now: R2 + 20 * HOUR, t }).mark, 'final');
  // What an admin pinned wins over the calendar.
  assert.equal(pageHead(OPEN({ status: 'final' }), { now: R2 + 10 * HOUR, t }).mark, 'final');
});

test('the line under the name: a team event says its size, anything but stroke play counts rounds', () => {
  assert.equal(pageHead(SCRAMBLE(), { now: day('2026-07-11') + 10 * HOUR, t }).facts, '7-р сарын 11 · Scramble · 2 хүний баг · 18 нүх');
  assert.equal(pageHead(SCRAMBLE({ format: 'fourball' }), { now: 0, t }).facts, '7-р сарын 11 · Four-Ball · 2 хүний баг · 18 нүх');
  assert.equal(pageHead(SCRAMBLE({ format: 'foursome' }), { now: 0, t }).facts, '7-р сарын 11 · Foursomes · 2 хүний баг · 18 нүх');
  assert.equal(pageHead(SCRAMBLE({ spTeamSize: 4 }), { now: 0, t }).facts, '7-р сарын 11 · Scramble · 4 хүний баг · 18 нүх');
  assert.equal(pageHead(DRAW({ rounds: 3 }), { now: 0, t }).facts, '9-р сарын 5–6 · Match play · 3 тойрог');
  // A format the app has no word for is written as the record has it; what the record lacks is left out.
  assert.equal(pageHead({ id: 'tn_x', format: 'texas', rounds: 1, startDate: '2026-08-21' }, { now: 0, t }).facts, '8-р сарын 21 · texas · 18 нүх');
  assert.equal(pageHead({ id: 'tn_x', startDate: '2026-08-21' }, { now: 0, t }).facts, '8-р сарын 21');
  const bare = pageHead({ id: 'tn_bare' }, { now: 0, t });
  assert.deepEqual([bare.name, bare.where, bare.facts, bare.state, bare.mark], ['—', '', '', 'upcoming', 'soon']);
  assert.equal(pageHead({ id: 'tn_x', name: '  Open  ', venue: ' Sky ', city: '' }, { now: 0, t }).where, 'Sky');
  assert.equal(pageHead({ id: 'tn_x', name: '  Open  ', city: 'Улаанбаатар' }, { now: 0, t }).name, 'Open');
});

test('a cup’s head: where and when on one line, the session beside the mark, and the two teams’ score', () => {
  assert.deepEqual(pageHead(CUP(), { now: CUP_DAY, t }), {
    state: 'live', kind: 'cup', mark: 'live', status: '1 дэх өдөр — SINGLES', name: 'M Cup',
    where: 'Chinggis Khaan Golf Course · 9-р сарын 5–6', facts: '',
    logo: null,
    scoreboard: {
      // A whole name stands under the short one only where it says more: «Wellcom» under «WELLCOM» would not.
      a: { short: 'ALTAI', name: 'Altai Holding', color: '#3D5A99', logo: null, points: '0', behind: false },
      b: { short: 'WELLCOM', name: null, color: '#B45A1B', logo: null, points: '0', behind: false },
      spoken: 'ALTAI 0, WELLCOM 0',
    },
    tabs: ['match', 'schedule', 'info'],
  });
  // The city has no room on a cup's one line; the «Мэдээлэл» tab has it.
  assert.equal(pageHead(CUP({ city: 'Улаанбаатар' }), { now: CUP_DAY, t }).where, 'Chinggis Khaan Golf Course · 9-р сарын 5–6');
  assert.equal(pageHead(CUP({ venue: '' }), { now: CUP_DAY, t }).where, '9-р сарын 5–6');
});

test('a cup’s scoreboard: the points as a scoreboard prints them, and the side that is behind', () => {
  const board = (matches: Record<string, unknown>) => pageHead(CUP({ mp: { matches } }), { now: CUP_DAY, t }).scoreboard!;
  // One match taken by the first team and one shared: 1.5 to 0.5.
  const ahead = board({ m1: { sessionId: 's1', number: 1, holes: TAKEN('a') }, m2: { sessionId: 's1', number: 2, holes: SHARED() } });
  assert.deepEqual([ahead.a.points, ahead.a.behind, ahead.b.points, ahead.b.behind], ['1.5', false, '0.5', true]);
  assert.equal(ahead.spoken, 'ALTAI 1.5, WELLCOM 0.5');
  // Level, neither side is behind — with points or with none.
  const level = board({ m1: { sessionId: 's1', number: 1, holes: TAKEN('a') }, m2: { sessionId: 's1', number: 2, holes: TAKEN('b') } });
  assert.deepEqual([level.a.points, level.a.behind, level.b.points, level.b.behind], ['1', false, '1', false]);
  // A match still on the course pays nothing yet.
  const early = board({ m1: { sessionId: 's1', number: 1, holes: { 1: 'b', 2: 'b' } } });
  assert.deepEqual([early.a.points, early.b.points, early.a.behind], ['0', '0', false]);
});

test('a cup’s teams: the colours the organiser chose, a mark a phone can draw, a name with no short one', () => {
  const sides = (teams: Record<string, unknown>) => pageHead(CUP({ mp: { teams } }), { now: CUP_DAY, t }).scoreboard!;
  const own = sides({ a: { name: 'Altai Holding', short: 'ALTAI', color: '#0A7A3C', logo: PNG }, b: { name: 'Wellcom', short: 'WELLCOM', color: '#B3202A', logo: SVG } });
  assert.deepEqual([own.a.color, own.a.logo, own.b.color, own.b.logo], ['#0A7A3C', PNG, '#B3202A', null]);
  // With no short name the whole one is the only one — said once.
  const long = sides({ a: { name: 'Altai Holding' }, b: { name: 'Wellcom' } });
  assert.deepEqual([long.a.short, long.a.name, long.b.short, long.b.name], ['Altai Holding', null, 'Wellcom', null]);
  // No teams named at all: the two sides still have something to be called.
  const bare = sides({});
  assert.deepEqual([bare.a.short, bare.a.name, bare.b.short, bare.b.name], ['Team A', null, 'Team B', null]);
  // A colour that is no colour gives way to the side's own.
  assert.equal(sides({ a: { name: 'A', color: 'red; background:url(x)' }, b: { name: 'B' } }).a.color, '#3D5A99');
});

test('the scoreboard’s type: the design’s sizes where a half has room, the next ones down where it has not', () => {
  const side = (short: string, points: string, more: Partial<TeamSide> = {}): TeamSide => ({ short, name: 'The whole name', color: '#3D5A99', logo: null, points, behind: false, ...more });
  const of = (a: TeamSide, b: TeamSide): Scoreboard => ({ a, b, spoken: '' });
  // The room one half has for a team's mark, its name and its points: half the board inside its padding, less the gap
  // between the two. 152.5 on a phone 390 wide, of which the mark and its gap take 18.
  const room = (width: number) => (width - 2 * BOARD.inset - BOARD.split) / 2 - 2 * BOARD.pad - BOARD.gap;
  assert.deepEqual([390, 360, 320].map(room), [152.5, 137.5, 117.5]);
  // The design's own board (06b), 390 wide: «WELLCOM» at 18 is 79.4 and «2.5» at 40 is 52.0 — 149.4 with the mark.
  const design = of(side('ALTAI', '3.5'), side('WELLCOM', '2.5'));
  assert.deepEqual(boardType(design, 390), { points: 40, short: 18 });
  // The last day's score is a figure longer: «11.5» at 40 is 72.2, and 169.6 is too much; at 34 and 16 it is 150.0.
  const late = of(side('ALTAI', '12.5'), side('WELLCOM', '11.5'));
  assert.deepEqual(boardType(late, 390), { points: 34, short: 16 });
  // A narrower phone has less room for the same board; the widest has room for the last day's too.
  assert.deepEqual(boardType(design, 360), { points: 34, short: 16 });
  assert.deepEqual(boardType(design, 320), { points: 28, short: 14 });
  assert.deepEqual(boardType(late, 320), { points: 24, short: 12 });
  assert.deepEqual(boardType(late, 430), { points: 40, short: 18 });
  assert.deepEqual(boardType(late, 768), { points: 40, short: 18 });
  // Both halves are set alike: the longer side decides.
  assert.deepEqual(boardType(of(side('WELLCOM', '11.5'), side('ALTAI', '12.5')), 390), { points: 34, short: 16 });
  assert.deepEqual(boardType(of(side('ALTAI', '12.5'), side('ALTAI', '11.5')), 390), { points: 40, short: 18 });
  // Short names as long as the organiser's form lets them be: ten letters.
  assert.deepEqual(boardType(of(side('ULAANBAATR', '12.5'), side('CHINGGISKH', '11.5')), 390), { points: 26, short: 13 });
  // A team's logo is wider than the square that stands in for one.
  assert.deepEqual(boardType(of(side('ALTAI', '3.5'), side('WELLCOM', '2.5', { logo: 'data:image/png;base64,AAAA' })), 390), { points: 36, short: 17 });
  // A team with no short name goes by its whole one, which may take two lines — and is sized by the wider of the two.
  const whole = of(side('Улаанбаатар Голф Клуб', '12.5', { name: null }), side('Чингис Хаан Кантри Клуб', '11.5', { name: null }));
  assert.deepEqual([shortLines(whole.a), shortLines(design.a)], [2, 1]);
  assert.deepEqual(boardType(whole, 390), { points: 26, short: 13 });
  // On one line the same names would have to be far smaller than the type goes.
  const oneLine = of({ ...whole.a, name: 'x' }, { ...whole.b, name: 'x' });
  assert.deepEqual(boardType(oneLine, 390), { points: 22, short: 12 });
  // One word cannot be broken: two lines are no help to it.
  assert.deepEqual(boardType(of(side('WELLCOM', '11.5', { name: null }), side('ALTAI', '12.5', { name: null })), 390), { points: 34, short: 16 });
  // Where nothing fits the type stops at its smallest, and the name is what is cut short.
  assert.deepEqual(boardType(late, 200), { points: 22, short: 12 });
  // Before a match is decided, and with nothing to call the teams by.
  assert.deepEqual(boardType(of(side('Team A', '0', { name: null }), side('Team B', '0', { name: null })), 320), { points: 40, short: 18 });
});

test('beside a cup’s mark: the session, what settles a level cup, and who took the playoff', () => {
  const head = (mp: Record<string, unknown>, extra: Record<string, unknown> = {}, now = CUP_DAY) => pageHead(CUP({ mp, ...extra }), { now, t });
  const sessions = {
    s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES' },
    s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL' },
    s3: { id: 's3', day: 2, number: 1, format: 'SINGLES' },
  };
  const done = { m1: { sessionId: 's1', number: 1, holes: TAKEN('a') } };
  // The session with a match on the course; with none, the first that still has a match to finish.
  assert.equal(head({ sessions, matches: { ...done, m2: { sessionId: 's2', number: 2, holes: { 1: 'h' } }, m3: { sessionId: 's3', number: 3 } } }).status, '1 дэх өдөр — FOUR-BALL');
  assert.equal(head({ sessions, matches: { ...done, m2: { sessionId: 's2', number: 2, holes: TAKEN('b') }, m3: { sessionId: 's3', number: 3 } } }).status, '2 дахь өдөр — SINGLES');
  // A cup with no sessions says only that it is being played; so does one with nothing drawn yet — no session is
  // the one to be looking at.
  assert.equal(head({ sessions: {}, matches: { m1: { number: 1, holes: { 1: 'a' } } } }).status, 'Явагдаж байна');
  assert.equal(head({ sessions, matches: {} }).status, 'Явагдаж байна');
  assert.equal(head({ sessions, matches: { m1: null } }).status, 'Явагдаж байна');
  // What is kept where the matches are, and is no match, is not a match drawn.
  assert.equal(head({ sessions, matches: { m1: true, m2: 'm2' } }).status, 'Явагдаж байна');
  assert.equal(head({ sessions, matches: 'none' }).status, 'Явагдаж байна');
  // Every match decided and the points level: a playoff decides it. Said only while the cup is being played.
  const level = { sessions, matches: { ...done, m2: { sessionId: 's2', number: 2, holes: TAKEN('b') } } };
  assert.equal(head(level).status, 'Оноо тэнцлээ — playoff шийднэ');
  assert.equal(head(level, { status: 'final' }).status, null);
  // The playoff drawn and on the course: the cup is still level, and the playoff is where to look.
  const playoff = (holes: Record<number, string>) => ({
    sessions: { ...sessions, sp: { id: 'sp', day: 2, number: 2, format: 'FOURSOMES', playoff: true, holeList: [1, 8, 9] } },
    matches: { ...level.matches, mp1: { sessionId: 'sp', number: 1, playoff: true, totalHoles: 3, holeList: [1, 8, 9], holes } },
  });
  assert.equal(head(playoff({ 1: 'a' })).status, 'Оноо тэнцлээ — playoff шийднэ');
  // Won — on the third hole, or on an extra one: who took it, for as long as the page is there.
  const won = playoff({ 1: 'h', 2: 'b', 3: 'h' });
  assert.equal(head(won).status, 'WELLCOM playoff-оор ялав');
  assert.equal(head(won, { status: 'final' }).status, 'WELLCOM playoff-оор ялав');
  assert.equal(head(playoff({ 1: 'h', 2: 'h', 3: 'h', 4: 'a' }), { status: 'final' }).status, 'ALTAI playoff-оор ялав');
  // The points stay level: a playoff pays none, and neither side is drawn behind.
  const board = head(won, { status: 'final' }).scoreboard!;
  assert.deepEqual([board.a.points, board.b.points, board.a.behind, board.b.behind], ['1', '1', false, false]);
  // Over on points, or still to come: the mark says it all, and the scoreboard stands.
  const over = head({ sessions, matches: done }, { status: 'final' });
  assert.deepEqual([over.mark, over.status, over.scoreboard?.spoken], ['final', null, 'ALTAI 1, WELLCOM 0']);
  const soon = head({ sessions, matches: { m1: { sessionId: 's1', number: 1 } } }, {}, day('2026-09-01'));
  assert.deepEqual([soon.mark, soon.status, soon.scoreboard?.spoken], ['soon', null, 'ALTAI 0, WELLCOM 0']);
});

test('a draw of singles: the board’s two lines under the name, no scoreboard, and the Match Center first', () => {
  assert.deepEqual(pageHead(DRAW({ rounds: 3, city: 'Улаанбаатар' }), { now: CUP_DAY, t }), {
    state: 'live', kind: 'singles', mark: 'live', status: 'Явагдаж байна', name: 'Match Play Championship',
    where: 'Chinggis Khaan Golf Course · Улаанбаатар', facts: '9-р сарын 5–6 · Match play · 3 тойрог',
    logo: null, scoreboard: null, tabs: ['match', 'schedule', 'info'],
  });
  // Rounds are not what match play is counted in: no «R1» beside the mark.
  assert.equal(pageHead(DRAW({ rounds: 3, currentRound: 2 }), { now: CUP_DAY, t }).status, 'Явагдаж байна');
  // Teams or sessions on a record that calls itself match play make it a cup.
  assert.equal(pageHead({ ...DRAW(), mp: { ...DRAW().mp, sessions: { s1: { id: 's1', day: 1, number: 1, format: 'SINGLES' } } } }, { now: CUP_DAY, t }).kind, 'cup');
  assert.equal(pageHead(CUP({ format: 'match' }), { now: CUP_DAY, t }).kind, 'cup');
});

test('what a page is of: a board for whatever is ranked on one, the Match Center for match play', () => {
  // Every kind that is ranked on a board has the board first.
  for (const format of ['stroke', 'scramble', 'fourball', 'foursome', 'texas', undefined]) {
    const head = pageHead({ ...OPEN(), format }, { now: R2, t });
    assert.deepEqual([head.kind, head.scoreboard, head.tabs], ['board', null, ['board', 'schedule', 'info']], String(format));
  }
  // A cup that carries a board of its own as well — a record from before matches were kept — has both, the matches first.
  const both = pageHead(CUP({ entries: [{ name: 'Бат Ганболд', total: -1 }] }), { now: CUP_DAY, t });
  assert.deepEqual([both.kind, both.tabs], ['cup', ['match', 'board', 'schedule', 'info']]);
  assert.deepEqual(board(CUP({ entries: [{ name: 'Бат Ганболд', total: -1 }] }), { now: CUP_DAY }).tables[0].rows.map(r => r.kind === 'row' && r.name), ['Бат Ганболд']);
  // A cup with no record of matches at all has no scoreboard to draw, and still its tabs.
  const none = pageHead({ id: 'tn_cup', name: 'M Cup', format: 'ryder' }, { now: CUP_DAY, t });
  assert.deepEqual([none.kind, none.scoreboard, none.status, none.tabs], ['cup', null, null, ['match', 'schedule', 'info']]);
});

test('the «Флайтууд» tab is there once a round is drawn, between the board and the draw', () => {
  const tabs = (tn: Tournament) => pageHead(tn, { now: R2, t }).tabs;
  assert.deepEqual(tabs(DRAWN()), ['board', 'flights', 'schedule', 'info']);
  assert.deepEqual(tabs(OPEN()), ['board', 'schedule', 'info'], 'nothing drawn yet');
  // A draw that was taken away again leaves no tab; a round drawn with nobody in its one flight still has it.
  const emptied = DRAWN(); emptied.sp.groups = { 1: {} };
  assert.deepEqual(tabs(emptied), ['board', 'schedule', 'info']);
  const bare = DRAWN(); bare.sp.groups = { 2: { g_x: { number: 1 } } };
  assert.deepEqual(tabs(bare), ['board', 'flights', 'schedule', 'info']);
  // A team event's flights are flights too.
  const scramble = SCRAMBLE(); (scramble.sp as Sp).groups = { 1: { g1: { number: 1, players: { 'u_gan+u_tem': true } } } };
  assert.deepEqual(tabs(scramble), ['board', 'flights', 'schedule', 'info']);
  // Match play has no flights, whatever was left on its record.
  assert.deepEqual(tabs({ ...CUP(), sp: DRAWN().sp }), ['match', 'schedule', 'info']);
});

test('the tournament’s mark: a picture a phone can draw, or none', () => {
  const logoOf = (logo: unknown) => pageHead(OPEN({ logo }), { now: R2, t }).logo;
  assert.equal(logoOf(PNG), PNG);
  for (const kind of ['jpeg', 'webp', 'gif']) assert.equal(logoOf(`data:image/${kind};base64,AAAA`), `data:image/${kind};base64,AAAA`);
  // V1's pages draw an SVG; React Native's Image does not.
  assert.equal(logoOf(SVG), null);
  for (const no of ['', 'https://ubgolf.club/logo.png', 'data:text/html;base64,AAAA', 'data:image/png;base64,<svg>', 7, null, {}]) assert.equal(logoOf(no), null, String(no));
});

test('the head in English', () => {
  setLang('en');
  try {
    const head = pageHead(OPEN({ city: 'Ulaanbaatar' }), { now: R2 + 10 * HOUR, t, lang: 'en' });
    assert.deepEqual([head.status, head.where, head.facts], ['R2 · In play', 'Sky Resort Golf Club · Ulaanbaatar', 'Aug 21–22 · Stroke play · 36 holes']);
    assert.equal(pageHead(SCRAMBLE(), { now: 0, t, lang: 'en' }).facts, 'Jul 11 · Scramble · teams of 2 · 18 holes');
    assert.equal(pageHead(DRAW({ rounds: 3 }), { now: 0, t, lang: 'en' }).facts, 'Sep 5–6 · Match play · 3 rounds');
    const cup = pageHead(CUP(), { now: CUP_DAY, t, lang: 'en' });
    assert.deepEqual([cup.status, cup.where, cup.facts], ['Day 1 — SINGLES', 'Chinggis Khaan Golf Course · Sep 5–6', '']);
  } finally {
    setLang('mn');
  }
});

// ---- The board ----

test('the board in its second round: the places, who moved, the rounds in columns, the total, how far round', () => {
  const b = board(OPEN(), { now: R2 + 12 * HOUR });
  assert.equal(b.state, 'ok');
  assert.deepEqual(b.columns, { total: 'Нийт', thru: 'Нүх', rounds: ['R1', 'R2'] });
  assert.deepEqual(b.tables.map(x => [x.key, x.heading, x.who, x.rest]), [['board', null, 'Тоглогч · 4', 0]]);
  assert.deepEqual(lines(b), [
    'T1 = | John Smith [1] | −3 E | −3 | 9',
    'T1 = | Тэмүүлэн Дорж [1] | −3 E | −3 | 9',
    '3 = | Ганболд Бат [ТА] | −2 +1 | −1 | 12',
    '4 = | Энхжин Сараа | +4 – | +4 | F',
  ]);
  assert.deepEqual(b.divisions, []);
  assert.equal(b.warn, null);
  assert.equal(b.label, null);
});

test('under par is the red one, level is quiet, over is plain ink, and no score has none', () => {
  const [guest, , gan, enkh] = rowsOf(board(OPEN(), { now: R2 + 12 * HOUR }));
  assert.deepEqual(guest.total, { text: '−3', tone: 'under' });
  assert.deepEqual(guest.rounds, [{ text: '−3', tone: 'under' }, { text: 'E', tone: 'even' }]);
  assert.deepEqual(gan.rounds, [{ text: '−2', tone: 'under' }, { text: '+1', tone: 'over' }]);
  assert.deepEqual(enkh.rounds, [{ text: '+4', tone: 'over' }, { text: '–', tone: 'none' }]);
  assert.deepEqual(enkh.total, { text: '+4', tone: 'over' });
});

test('a row opens the player’s card in the app, read as the board is, and each row has a key of its own', () => {
  const b = board(OPEN(), { now: R2 + 12 * HOUR });
  assert.deepEqual(rowsOf(b).map(r => [r.key, r.card]), [
    ['board:p_guest', cardOf('tn_open', 'p_guest')],
    ['board:u_tem', cardOf('tn_open', 'u_tem')],
    ['board:u_gan', cardOf('tn_open', 'u_gan')],
    ['board:u_enkh', cardOf('tn_open', 'u_enkh')],
  ]);
  // A board read net opens its cards read net; one that cannot be read net opens them as it is read.
  const net = board(OPEN(), { now: R2 + 12 * HOUR, net: true });
  assert.equal(net.net, true);
  // (Net, mid-round: Тэмүүлэн −27, Ганболд −17, Энхжин −16, and the guest with no handicap −3.)
  assert.deepEqual(rowsOf(net).map(r => r.card?.params), [
    { id: 'tn_open', pid: 'u_tem', net: '1' }, { id: 'tn_open', pid: 'u_gan', net: '1' },
    { id: 'tn_open', pid: 'u_enkh', net: '1' }, { id: 'tn_open', pid: 'p_guest', net: '1' },
  ]);
  assert.deepEqual(rowsOf(net).map(r => r.total.text), ['−27', '−17', '−16', '−3']);
  const points = board(OPEN({ spScoring: 'stableford' }), { now: R2 + 12 * HOUR, net: true });
  assert.ok(rowsOf(points).length === 4 && rowsOf(points).every(r => r.card !== null && !('net' in r.card.params)));
  // A roster key that could not stand in an address of V1's: the row opens its card all the same, and is told from the others by its place.
  const odd = board(OPEN({ players: { 'x y': { name: 'Odd Key' } }, scores: { ...ON_COURSE(), 'x y': { 1: card(-9) } } }), { now: R2 + 12 * HOUR });
  const first = rowsOf(odd)[0];
  assert.deepEqual([first.name, first.card, first.key], ['Odd Key', cardOf('tn_open', 'x y'), 'board:#0']);
  assert.equal(new Set(rowsOf(odd).map(r => r.key)).size, 5);
  // A key longer than the database holds is nobody's: the line is there, and opens nothing.
  const long = 'k'.repeat(769);
  const far = board(OPEN({ players: { [long]: { name: 'Long Key' } }, scores: { ...ON_COURSE(), [long]: { 1: card(-9) } } }), { now: R2 + 12 * HOUR });
  assert.deepEqual([rowsOf(far)[0].name, rowsOf(far)[0].card], ['Long Key', null]);
});

test('a line with nothing against its name has nothing in the round columns', () => {
  const b = board(OPEN({ players: { p_late: { name: 'Late Entry' } } }), { now: R2 + 12 * HOUR });
  assert.equal(lines(b).at(-1), '– | Late Entry | · · | – | –');
  assert.deepEqual(rowsOf(b).at(-1)?.rounds, [{ text: '', tone: 'none' }, { text: '', tone: 'none' }]);
  assert.equal(rowsOf(b).at(-1)?.move, null);
});

test('the first round has no round column: it would say the total again', () => {
  const b = board(OPEN({ scores: { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3) } } }), { now: R1 + 12 * HOUR });
  assert.deepEqual(b.columns.rounds, []);
  assert.deepEqual(lines(b), [
    '1 | Тэмүүлэн Дорж [1] | −3 | F',
    '2 | Ганболд Бат [ТА] | −2 | 9',
    '– | John Smith | – | –',
    '– | Энхжин Сараа | – | –',
  ]);
  // Nobody out at all: everybody in the field, nobody placed, nobody first.
  const before = board(OPEN({ scores: {} }), { now: R1 - 40 * HOUR });
  assert.equal(before.state, 'ok');
  assert.deepEqual(lines(before), [
    '– | John Smith | – | –',
    '– | Ганболд Бат [ТА] | – | –',
    '– | Тэмүүлэн Дорж | – | –',
    '– | Энхжин Сараа | – | –',
  ]);
});

test('on a narrow phone the rounds stand under the name', () => {
  const b = board(OPEN(), { now: R2 + 12 * HOUR, wide: false });
  assert.deepEqual(b.columns.rounds, []);
  assert.deepEqual(lines(b), [
    'T1 = | John Smith [1] (R1 −3 · R2 E) | −3 | 9',
    'T1 = | Тэмүүлэн Дорж [1] (R1 −3 · R2 E) | −3 | 9',
    '3 = | Ганболд Бат [ТА] (R1 −2 · R2 +1) | −1 | 12',
    '4 = | Энхжин Сараа (R1 +4 · R2 –) | +4 | F',
  ]);
});

test('three rounds do not fit beside a name on any phone', () => {
  const three = (scores: object) => OPEN({ rounds: 3, endDate: '2026-08-23', scores });
  // The second of three: two columns still.
  assert.deepEqual(board(three(ON_COURSE()), { now: R2 + 12 * HOUR }).columns.rounds, ['R1', 'R2']);
  const b = board(three({ u_gan: { 1: card(-2), 2: card(1), 3: card(0, 4) }, u_tem: { 1: card(-3), 2: card(0) } }), { now: R2 + 34 * HOUR });
  assert.deepEqual(b.columns.rounds, []);
  assert.deepEqual(lines(b), [
    '1 = | Тэмүүлэн Дорж [1] (R1 −3 · R2 E · R3 –) | −3 | F',
    '2 = | Ганболд Бат [ТА] (R1 −2 · R2 +1 · R3 E) | −1 | 4',
    // Nothing against their name in any round: no line of dashes under it.
    '– | John Smith | – | –',
    '– | Энхжин Сараа | – | –',
  ]);
});

test('who moved since the round before', () => {
  const b = board(EIGHT({ a: 2, b: -3, c: 0, d: -4, e: [1, 9], f: [0, 12], g: [-1, 3], h: [0, 1] }), { now: R2 + 12 * HOUR, viewer: { id: 'u_d' } });
  assert.deepEqual(lines(b), [
    '1 ▲1 | Player B [1] | −2 −3 | −5 | F',
    '2 ▲2 | Player D [ТА] | E −4 | −4 | F',
    'T3 ▼2 | Player A | −4 +2 | −2 | F',
    'T3 ▼1 | Player C | −2 E | −2 | F',
    'T5 ▼1 | Player E | E +1 | +1 | 9',
    'T5 ▲1 | Player F | +1 E | +1 | 12',
    '7 = | Player G | +3 −1 | +2 | 3',
    '8 = | Player H | +5 E | +5 | 1',
  ]);
  assert.deepEqual(rowsOf(b).slice(0, 3).map(r => r.move), [{ dir: 'up', n: 1 }, { dir: 'up', n: 2 }, { dir: 'down', n: 2 }]);
  assert.deepEqual(rowsOf(b)[6].move, { dir: 'same', n: 0 });
  // Nothing to compare with in a first round.
  assert.deepEqual(rowsOf(board(EIGHT(), { now: R1 + 20 * HOUR })).map(r => r.move), Array(8).fill(null));
});

test('the cut still ahead: a line under the last who would make it', () => {
  const b = board(EIGHT({}, CUT), { now: R1 + 20 * HOUR, viewer: { id: 'u_d' } });
  assert.deepEqual(lines(b), [
    '1 | Player A [1] | −4 | F',
    'T2 | Player B | −2 | F',
    'T2 | Player C | −2 | F',
    '—— CUT ШУГАМ · эхний 3',
    'T4 | Player D [ТА] | E | F',
    'T4 | Player E | E | F',
    '6 | Player F | +1 | F',
    '7 | Player G | +3 | F',
    '8 | Player H | +5 | F',
  ]);
  assert.deepEqual(b.tables[0].rows[3], { kind: 'cut', key: 'board:line', left: 'CUT ШУГАМ', right: 'эхний 3' });
  // Level with the last place makes it too: two get through a cut of one more.
  const two = board(EIGHT({}, { cutAfterRound: 1, cutSize: 2 }), { now: R1 + 20 * HOUR });
  assert.equal(lines(two)[3], '—— CUT ШУГАМ · эхний 2');
  // A size typed as text, or with a fraction, is the whole number in it.
  assert.equal(lines(board(EIGHT({}, { cutAfterRound: 1, cutSize: '3' }), { now: R1 + 20 * HOUR }))[3], '—— CUT ШУГАМ · эхний 3');
  assert.equal(lines(board(EIGHT({}, { cutAfterRound: 1, cutSize: 3.9 }), { now: R1 + 20 * HOUR }))[3], '—— CUT ШУГАМ · эхний 3');
  // No cut, no line.
  assert.equal(board(EIGHT(), { now: R1 + 20 * HOUR }).tables[0].rows.some(r => r.kind === 'cut'), false);
});

test('the cut made: a line over those who missed it, each saying so where the holes would be', () => {
  const b = board(CUT_MADE(), { now: R2 + 12 * HOUR, viewer: { id: 'u_f' } });
  assert.deepEqual(lines(b), [
    '1 ▲1 | Player B [1] | −2 −3 | −5 | 9',
    '2 ▼1 | Player A | −4 +1 | −3 | 9',
    '3 ▼1 | Player C | −2 E | −2 | 6',
    '—— CUT-ээс хасагдсан · эхний 3',
    '– | Player D [out] | E – | E | CUT',
    '– | Player E [out] | E – | E | CUT',
    '– | Player F [ТА] [out] | +1 – | +1 | CUT',
    '– | Player G [out] | +3 – | +3 | CUT',
    '– | Player H [out] | +5 – | +5 | CUT',
  ]);
  assert.deepEqual(b.tables[0].rows[3], { kind: 'cut', key: 'board:missed', left: 'CUT-ээс хасагдсан', right: 'эхний 3' });
  // A line that is out has no place to have moved from.
  assert.deepEqual(rowsOf(b).slice(3).map(r => r.move), Array(5).fill(null));
  // The member who missed it is told so where their place would be.
  assert.deepEqual(b.mine, {
    caption: 'Таны байр', pos: 'CUT', totalLabel: 'Нийт', total: { text: '+1', tone: 'over' }, thruLabel: 'Нүх', thru: 'F',
  });
});

test('a withdrawal comes last, with no place, and says so', () => {
  const tn = OPEN({ players: { u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, status: 'wd' } } });
  const b = board(tn, { now: R2 + 12 * HOUR, viewer: TEM });
  assert.deepEqual(lines(b), [
    '1 = | John Smith [1] | −3 E | −3 | 9',
    '2 = | Ганболд Бат | −2 +1 | −1 | 12',
    '3 = | Энхжин Сараа | +4 – | +4 | F',
    '– | Тэмүүлэн Дорж [ТА] [out] | −3 E | −3 | WD',
  ]);
  assert.deepEqual([b.mine?.pos, b.mine?.thru], ['WD', 'WD']);
});

test('twenty rows, and how many more «Цааш үзэх» would bring', () => {
  const four = board(CUT_MADE(), { now: R2 + 12 * HOUR, limit: 4 });
  assert.deepEqual(lines(four), [
    '1 ▲1 | Player B [1] | −2 −3 | −5 | 9',
    '2 ▼1 | Player A | −4 +1 | −3 | 9',
    '3 ▼1 | Player C | −2 E | −2 | 6',
    '—— CUT-ээс хасагдсан · эхний 3',
    '– | Player D [out] | E – | E | CUT',
  ]);
  assert.deepEqual([four.tables[0].who, four.tables[0].rest], ['Тоглогч · 8', 4]);
  // The line over those who missed the cut comes with the first of them.
  const three = board(CUT_MADE(), { now: R2 + 12 * HOUR, limit: 3 });
  assert.equal(lines(three).length, 3);
  assert.equal(three.tables[0].rest, 5);
  // The line under the last who would make it stands at the foot of a page that ends there.
  const ahead = board(EIGHT({}, CUT), { now: R1 + 20 * HOUR, limit: 3 });
  assert.equal(lines(ahead).at(-1), '—— CUT ШУГАМ · эхний 3');
  assert.equal(ahead.tables[0].rest, 5);
  assert.equal(board(EIGHT({}, CUT), { now: R1 + 20 * HOUR, limit: 2 }).tables[0].rows.some(r => r.kind === 'cut'), false);
  const all = board(CUT_MADE(), { now: R2 + 12 * HOUR, limit: 20 });
  assert.equal(all.tables[0].rest, 0);
});

test('the search: by a piece of the name, in any case; the cut is not drawn in what it finds', () => {
  const found = board(EIGHT({}, CUT), { now: R1 + 20 * HOUR, query: '  player C ' });
  assert.deepEqual(lines(found), ['T2 | Player C | −2 | F']);
  assert.equal(found.tables[0].who, 'Тоглогч · 1');
  assert.deepEqual(lines(board(OPEN(), { now: R2 + 12 * HOUR, query: 'ГАНБ' })), ['3 = | Ганболд Бат [ТА] | −2 +1 | −1 | 12']);
  assert.deepEqual(lines(board(CUT_MADE(), { now: R2 + 12 * HOUR, query: 'player' })).filter(l => l.startsWith('——')), []);
  // The page is counted in what was found.
  const paged = board(CUT_MADE(), { now: R2 + 12 * HOUR, query: 'player', limit: 5 });
  assert.deepEqual([paged.tables[0].who, paged.tables[0].rest, paged.tables[0].rows.length], ['Тоглогч · 8', 3, 5]);
  const some = board(OPEN(), { now: R2 + 12 * HOUR, query: 'н', limit: 2 });
  assert.deepEqual([some.tables[0].who, some.tables[0].rest, lines(some).length], ['Тоглогч · 3', 1, 2]);
});

test('the search finds nobody: the page says so, and the member’s own place stays', () => {
  const none = board(OPEN(), { now: R2 + 12 * HOUR, query: 'zzz' });
  assert.equal(none.state, 'none');
  assert.deepEqual(none.tables, []);
  assert.equal(none.mine?.pos, '3');
  assert.deepEqual(none.columns.rounds, ['R1', 'R2']);
});

test('a board nobody is on is empty', () => {
  const bare = board({ id: 'tn_bare', name: 'Bare', format: 'stroke', startDate: '2026-08-21' }, { now: R1 + HOUR });
  assert.deepEqual([bare.state, bare.tables, bare.divisions, bare.mine, bare.door], ['empty', [], [], null, null]);
  assert.equal(board({ id: 'tn_bare', startDate: '2026-08-21', sp: { players: {} } }, { now: R1 + HOUR }).state, 'empty');
  // A search on an empty board is still an empty board.
  assert.equal(board({ id: 'tn_bare' }, { now: R1 + HOUR, query: 'x' }).state, 'empty');
});

test('net: each line’s handicap comes off every round, and stands under the name', () => {
  const gross = board(OPEN({ scores: ALL_IN() }), { now: R2 + 20 * HOUR });
  assert.equal(gross.net, false);
  assert.deepEqual(lines(gross), [
    '1 ▲2 | Ганболд Бат [ТА] [1] | −2 −3 | −5 | F',
    '2 ▼1 | Тэмүүлэн Дорж | −3 E | −3 | F',
    '3 ▼2 | John Smith | −3 +1 | −2 | F',
    '4 = | Энхжин Сараа | +4 +2 | +6 | F',
  ]);
  const net = board(OPEN({ scores: ALL_IN() }), { now: R2 + 20 * HOUR, net: true });
  assert.equal(net.net, true);
  assert.deepEqual(lines(net), [
    '1 = | Энхжин Сараа [1] (HCP 20) | −16 −18 | −34 | F',
    '2 = | Тэмүүлэн Дорж (HCP 12) | −15 −12 | −27 | F',
    '3 = | Ганболд Бат [ТА] (HCP 8) | −10 −11 | −21 | F',
    // No handicap: nothing comes off, and nothing is said.
    '4 = | John Smith | −3 +1 | −2 | F',
  ]);
  assert.deepEqual(net.mine?.total, { text: '−21', tone: 'under' });
  assert.equal(net.mine?.pos, '3');
});

test('net is a choice only where somebody has a handicap', () => {
  const scratch = OPEN({ players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж' }, u_enkh: { name: 'Энхжин Сараа' } } });
  const b = board(scratch, { now: R2 + 12 * HOUR, net: true });
  assert.equal(b.net, null);
  assert.equal(rowsOf(b).every(r => r.sub === null), true);
  assert.equal(lines(b)[2], '3 = | Ганболд Бат [ТА] | −2 +1 | −1 | 12');
  // Nor on a record from before scores were kept in the app, whatever its lines carry.
  const sheet = SHEET();
  (sheet.entries as Record<string, unknown>[])[0].hcp = 5;
  const old = board(sheet, { now: day('2025-09-13') + 10 * HOUR, net: true });
  assert.equal(old.net, null);
  assert.equal(rowsOf(old).every(r => r.sub === null), true);
});

test('Stableford: points, the better the more; said instead of a choice, with the handicap they were counted off', () => {
  const b = board(OPEN({ spScoring: 'stableford' }), { now: R2 + 12 * HOUR, net: true });
  assert.deepEqual([b.net, b.label, b.warn], [null, 'Stableford · Net', null]);
  assert.deepEqual(b.columns, { total: 'оноо', thru: 'Нүх', rounds: ['R1', 'R2'] });
  assert.deepEqual(lines(b), [
    '1 ▲1 | Тэмүүлэн Дорж [1] (HCP 12) | 51 24 | 75 | 9',
    '2 ▲1 | Ганболд Бат [ТА] (HCP 8) | 46 28 | 74 | 12',
    '3 ▲1 | John Smith | 39 18 | 57 | 9',
    '4 ▼3 | Энхжин Сараа (HCP 20) | 52 – | 52 | F',
  ]);
  // Points are plain ink: none of them is «under».
  assert.deepEqual(rowsOf(b)[0].total, { text: '75', tone: 'over' });
  assert.deepEqual(b.mine, {
    caption: 'Таны байр', pos: '2', totalLabel: 'оноо', total: { text: '74', tone: 'over' }, thruLabel: 'Нүх', thru: '12',
  });
  // No points on the holes played is «0» in plain ink: it is not level par.
  const blown = board(OPEN({ spScoring: 'stableford', scores: { u_gan: { 1: { 1: 12, 2: 12 } }, u_tem: { 1: card(0, 2) } } }), { now: R1 + 12 * HOUR });
  assert.deepEqual(rowsOf(blown).find(r => r.mine)?.total, { text: '0', tone: 'over' });
  // On a narrow phone the handicap and the rounds share the line under the name.
  assert.equal(rowsOf(board(OPEN({ spScoring: 'stableford' }), { now: R2 + 12 * HOUR, wide: false }))[1].sub, 'HCP 8 · R1 46 · R2 28');
});

test('Stableford on a course with no par for each hole: no points, and the page says why', () => {
  const b = board(OPEN({ spScoring: 'stableford', course: '', venue: 'Somewhere' }), { now: R2 + 12 * HOUR });
  assert.equal(b.warn, 'Энэ талбайн нүх бүрийн пар бүртгэлгүй тул Stableford оноо бодогдохгүй.');
  assert.equal(rowsOf(b).every(r => r.total.text === '–' && r.pos === '–'), true);
  // Stroke play on the same course needs no warning.
  assert.equal(board(OPEN({ course: '', venue: 'Somewhere' }), { now: R2 + 12 * HOUR }).warn, null);
});

test('in divisions: a table for each, the men first, and the choice between them', () => {
  const tn = OPEN({ spDivisions: 'gender' });
  const b = board(tn, { now: R2 + 12 * HOUR, viewer: ENKH });
  assert.deepEqual(b.divisions, [
    { id: 'all', label: 'Бүгд', on: true }, { id: 'male', label: 'Эр', on: false }, { id: 'female', label: 'Эм', on: false },
  ]);
  assert.deepEqual(b.tables.map(x => [x.key, x.heading, x.who]), [['male', 'Эрэгтэй', 'Тоглогч · 3'], ['female', 'Эмэгтэй', 'Тоглогч · 1']]);
  assert.deepEqual(lines(b, 0), [
    'T1 = | John Smith [1] | −3 E | −3 | 9',
    'T1 = | Тэмүүлэн Дорж [1] | −3 E | −3 | 9',
    '3 = | Ганболд Бат | −2 +1 | −1 | 12',
  ]);
  // Ranked on her own board: first of one, with nobody to have moved against.
  assert.deepEqual(lines(b, 1), ['1 | Энхжин Сараа [ТА] [1] | +4 – | +4 | F']);
  assert.equal(b.mine?.caption, 'Таны байр · Эм');
  assert.equal(b.mine?.pos, '1');
  assert.deepEqual(rowsOf(b, 0).map(r => r.key), ['male:p_guest', 'male:u_tem', 'male:u_gan']);

  const women = board(tn, { now: R2 + 12 * HOUR, viewer: ENKH, division: 'female' });
  assert.deepEqual(women.tables.map(x => x.key), ['female']);
  assert.deepEqual(women.divisions.map(d => d.on), [false, false, true]);
  // The member's own place does not change with what is looked at.
  assert.equal(board(tn, { now: R2 + 12 * HOUR, viewer: GAN, division: 'female' }).mine?.caption, 'Таны байр · Эр');
  // A division the tournament does not have is all of them.
  const odd = board(tn, { now: R2 + 12 * HOUR, viewer: ENKH, division: 'senior' });
  assert.deepEqual(odd.tables.map(x => x.key), ['male', 'female']);
  assert.deepEqual(odd.divisions.map(d => d.on), [true, false, false]);
  // A search leaves out the table it found nobody in.
  assert.deepEqual(board(tn, { now: R2 + 12 * HOUR, query: 'энх' }).tables.map(x => [x.key, x.who]), [['female', 'Тоглогч · 1']]);
  // No divisions: no choice, no heading, and a choice left over from another page counts for nothing.
  const plain = board(OPEN(), { now: R2 + 12 * HOUR, division: 'female' });
  assert.deepEqual([plain.divisions, plain.tables.map(x => x.heading)], [[], [null]]);
});

test('in divisions each has its own cut', () => {
  const players: Roster = {};
  const scores: Record<string, unknown> = {};
  [['m1', 'male', -3], ['m2', 'male', -1], ['m3', 'male', 2], ['w1', 'female', 0], ['w2', 'female', 4], ['w3', 'female', 6]].forEach(([k, division, toPar]) => {
    players[`u_${k}`] = { name: `Player ${String(k).toUpperCase()}`, userId: `u_${k}`, division };
    scores[`u_${k}`] = { 1: card(toPar as number) };
  });
  const tn: Tournament = { ...OPEN(), spDivisions: 'gender', cutAfterRound: 1, cutSize: 2, sp: { players, scores } };
  const b = board(tn, { now: R1 + 20 * HOUR });
  assert.deepEqual(lines(b, 0), ['1 | Player M1 [1] | −3 | F', '2 | Player M2 | −1 | F', '—— CUT ШУГАМ · эхний 2', '3 | Player M3 | +2 | F']);
  assert.deepEqual(lines(b, 1), ['1 | Player W1 [1] | E | F', '2 | Player W2 | +4 | F', '—— CUT ШУГАМ · эхний 2', '3 | Player W3 | +6 | F']);
  assert.deepEqual(b.tables.map(x => x.rows.filter(r => r.kind === 'cut').map(r => r.key)), [['male:line'], ['female:line']]);
});

test('a team event ranks teams, and a member’s line is their team’s', () => {
  const b = board(SCRAMBLE(), { now: day('2026-07-11') + 12 * HOUR });
  assert.deepEqual(lines(b), [
    '1 | Б / В [1] | −3 | 16',
    '2 | Ганболд / Тэмүүлэн [ТА] | −2 | F',
    '3 | А / Энхжин | −1 | F',
  ]);
  assert.equal(b.tables[0].who, 'Баг · 3');
  // A team that plays one ball has a card, the team's.
  assert.deepEqual(rowsOf(b)[1].card, cardOf('tn_scr', 'u_gan+u_tem'));
  assert.equal(b.mine?.pos, '2');
  assert.equal(board(SCRAMBLE(), { now: day('2026-07-11') + 12 * HOUR, viewer: ENKH }).mine?.pos, '3');
  assert.equal(board(SCRAMBLE(), { now: day('2026-07-11') + 12 * HOUR, viewer: NOBODY }).mine, null);
});

test('a record from before scores were kept in the app: its saved lines, no card behind any, the member told by name', () => {
  const b = board(SHEET(), { now: day('2025-09-14') + 10 * HOUR });
  assert.deepEqual(b.columns.rounds, ['R1', 'R2']);
  assert.deepEqual(lines(b), [
    '1 = | Бат Ганболд [ТА] [1] | −2 −2 | −4 | F',
    '2 = | Дорж Тэмүүлэн | E E | E | 14',
    '– | Сараа Энхжин [out] | +3 – | +3 | WD',
  ]);
  assert.deepEqual(rowsOf(b).map(r => [r.key, r.card]), [['board:#0', null], ['board:#1', null], ['board:#2', null]]);
  assert.deepEqual([b.net, b.door], [null, null]);
  assert.equal(b.mine?.pos, '1');
});

test('a saved line that lacks its rounds or its name, or was typed untidily, is still a row', () => {
  const tn: Tournament = {
    id: 'tn_sheet2', name: 'Sheet', startDate: '2025-09-13', endDate: '2025-09-14',
    entries: [
      { name: 'Бат Ганболд', total: -4, thru: 'F', rounds: [-2, -2] },
      { name: '  Padded Name ', total: 5, thru: 'F' },
      { total: 8, thru: 'F', rounds: [8] },
      { name: 'Болд Цэнд', total: 9, thru: 'F', status: ' cut ', rounds: [9] },
    ],
  };
  const b = board(tn, { now: day('2025-09-14') + 10 * HOUR, viewer: null });
  assert.deepEqual(lines(b), [
    '1 = | Бат Ганболд [1] | −2 −2 | −4 | F',
    // No rounds saved: nothing in their columns, and nowhere to have moved from.
    '2 | Padded Name | · · | +5 | F',
    '3 ▼1 |  | +8 – | +8 | F',
    // A cut written in the sheet, in a record that does not say how many it let through.
    '—— CUT-ээс хасагдсан · ',
    '– | Болд Цэнд [out] | +9 – | +9 | CUT',
  ]);
  assert.deepEqual(b.tables[0].rows[3], { kind: 'cut', key: 'board:missed', left: 'CUT-ээс хасагдсан', right: '' });
});

test('how far round a saved line is, is a word on the page — the sheet says it with a number as readily as with a word', () => {
  const tn: Tournament = {
    id: 'tn_sheet3', name: 'Sheet', status: 'live', startDate: '2025-09-13', endDate: '2025-09-14',
    entries: [
      { name: 'Бат Ганболд', total: -4, thru: 12, rounds: [-2, -2] },
      { name: 'Дорж Тэмүүлэн', total: -1, thru: '14', rounds: [0, -1] },
      { name: 'Сараа Энхжин', total: 2, thru: 0, rounds: [2] },
      { name: 'Болд Цэнд', total: 3, thru: { holes: 5 }, rounds: [3] },
    ],
  };
  const b = board(tn, { now: day('2025-09-14') + 10 * HOUR, viewer: GAN });
  assert.deepEqual(rowsOf(b).map(r => r.thru), ['12', '14', '–', '–']);
  assert.equal(b.mine?.thru, '12');
});

test('how far round a line is follows what the tournament is: over is «F» for everybody, to come is nothing', () => {
  // What an admin pinned decides it, whatever the cards say.
  const over = board(OPEN({ status: 'final' }), { now: R2 + 12 * HOUR });
  assert.deepEqual([over.mine?.thru, rowsOf(over).map(r => r.thru)], ['F', ['F', 'F', 'F', 'F']]);
  const held = board(OPEN({ status: 'upcoming' }), { now: R2 + 12 * HOUR });
  assert.deepEqual([held.mine?.thru, rowsOf(held).map(r => r.thru)], ['–', ['–', '–', '–', '–']]);
});

test('the member’s own place over the board', () => {
  const b = board(OPEN(), { now: R2 + 12 * HOUR });
  assert.deepEqual(b.mine, {
    caption: 'Таны байр', pos: '3', totalLabel: 'Нийт', total: { text: '−1', tone: 'under' }, thruLabel: 'Нүх', thru: '12',
  });
  assert.equal(board(OPEN(), { now: R2 + 12 * HOUR, viewer: TEM }).mine?.pos, 'T1');
  // Over: everybody is «F».
  assert.deepEqual(board(OPEN({ scores: ALL_IN() }), { now: R2 + 20 * HOUR }).mine, {
    caption: 'Таны байр', pos: '1', totalLabel: 'Нийт', total: { text: '−5', tone: 'under' }, thruLabel: 'Нүх', thru: 'F',
  });
  // In the field with nothing against their name yet.
  assert.deepEqual(board(OPEN({ scores: {} }), { now: R1 - 40 * HOUR }).mine, {
    caption: 'Таны байр', pos: '–', totalLabel: 'Нийт', total: { text: '–', tone: 'none' }, thruLabel: 'Нүх', thru: '–',
  });
  // Not in it, or not signed in: no place, and nobody's row is marked.
  for (const viewer of [NOBODY, null, undefined] as PageViewer[]) {
    const other = board(OPEN(), { now: R2 + 12 * HOUR, viewer });
    assert.deepEqual([other.mine, other.door, rowsOf(other).some(r => r.mine)], [null, null, false]);
  }
});

test('the member’s way to score entry: their flight once the round is drawn, waiting for the tee time; their own card until then', () => {
  // No draw: their own card, and nothing to wait for.
  assert.deepEqual(board(OPEN(), { now: R2 + 12 * HOUR }).door, { route: entry('tn_open', 2, { pid: 'u_gan' }), opens: null });
  // Drawn: the flight's, from the moment it tees off. The address names the card too: should the flight be drawn
  // anew while the page is open, it still leads to where the card stands.
  const mine = entry('tn_open', 2, { gid: 'g_2_b', pid: 'u_gan' });
  assert.deepEqual(board(DRAWN(), { now: R2 + 8 * HOUR }).door, { route: mine, opens: '09:10-д нээгдэнэ' });
  assert.deepEqual(board(DRAWN(), { now: R2 + 9 * HOUR + 10 * MIN - 1 }).door, { route: mine, opens: '09:10-д нээгдэнэ' });
  assert.deepEqual(board(DRAWN(), { now: R2 + 9 * HOUR + 10 * MIN }).door, { route: mine, opens: null });
  assert.deepEqual(board(DRAWN(), { now: R2 + 8 * HOUR, viewer: ENKH }).door, { route: entry('tn_open', 2, { gid: 'g_2_a', pid: 'u_enkh' }), opens: '09:00-д нээгдэнэ' });
  // The morning of the first round.
  assert.deepEqual(board(DRAWN({ scores: {} }), { now: R1 + 7 * HOUR }).door, { route: entry('tn_open', 1, { gid: 'g_1_a', pid: 'u_gan' }), opens: '08:00-д нээгдэнэ' });
  // After it is over the way is still there (V1 keeps it too): the round the field was last in.
  assert.deepEqual(board(OPEN({ scores: ALL_IN() }), { now: R2 + 40 * HOUR }).door, { route: entry('tn_open', 2, { pid: 'u_gan' }), opens: null });
  // A roster key that could not stand in an address of V1's is a key like any other here.
  const odd = OPEN({ players: { 'x y': { name: 'Odd', userId: 'u_odd' } } });
  assert.deepEqual(board(odd, { now: R2 + 12 * HOUR, viewer: { id: 'u_odd' } }).door, { route: entry('tn_open', 2, { pid: 'x y' }), opens: null });
  // The card points at a flight that is gone — the draw was taken back: the card on its own, and no tee time to wait for.
  const gone = DRAWN();
  delete gone.sp.groups![2].g_2_b;
  assert.deepEqual(board(gone, { now: R2 + 8 * HOUR }).door, { route: entry('tn_open', 2, { pid: 'u_gan' }), opens: null });
});

test('a member of a team that plays one ball has a way to score entry once the round is drawn, and none before', () => {
  const day1 = day('2026-07-11');
  // Nothing drawn: the team's card is an official's to mark, and the member has none of their own.
  assert.equal(board(SCRAMBLE(), { now: day1 + 9 * HOUR }).door, null);
  // Drawn: the flight their team stands in.
  const scr = SCRAMBLE() as Tournament & { sp: Sp };
  scr.sp.groups = { 1: { g1: { number: 1, teeTime: '08:00', players: { 'u_gan+u_tem': true, 'u_a+u_enkh': true } } } };
  for (const pid of ['u_gan+u_tem', 'u_a+u_enkh', 'u_gan', 'u_tem', 'u_a', 'u_enkh']) scr.sp.players[pid] = { ...scr.sp.players[pid], groups: { 1: 'g1' } };
  const flight = entry('tn_scr', 1, { gid: 'g1', pid: 'u_gan' });
  assert.deepEqual(board(scr, { now: day1 + 7 * HOUR }).door, { route: flight, opens: '08:00-д нээгдэнэ' });
  assert.deepEqual(board(scr, { now: day1 + 9 * HOUR }).door, { route: flight, opens: null });
  // A member of a team that is in no flight still has none.
  assert.equal(board(scr, { now: day1 + 9 * HOUR, viewer: { id: 'u_b' } }).door, null);
});

test('whom the app lists the phone for when a tournament is opened: one who plays in it, a scorer a match names, and an official', () => {
  const ADMIN = { ...NOBODY, role: 'admin' };
  const MARSHAL = { ...NOBODY, role: 'marshal' };
  assert.equal(mayScore(OPEN(), GAN), true);
  assert.equal(mayScore(OPEN(), NOBODY), false, 'a member who is not in the field');
  assert.equal(mayScore(OPEN(), ADMIN), true);
  assert.equal(mayScore(OPEN(), MARSHAL), true);
  assert.equal(mayScore(OPEN(), { ...NOBODY, role: 'member' }), false);
  for (const viewer of [null, undefined, { id: '' }] as PageViewer[]) assert.equal(mayScore(OPEN(), viewer), false);
  // A member the roster keeps under an older key is told by the id on it; a member of a team by their own entry.
  assert.equal(mayScore(OPEN({ players: { p_old: { name: 'Цэнд Болд', userId: 'u_none' } } }), NOBODY), true);
  assert.equal(mayScore(SCRAMBLE(), GAN), true);
  assert.equal(mayScore(SCRAMBLE(), NOBODY), false);
  // Nothing is entered on a board typed in by hand: nobody's phone is listed for it.
  for (const viewer of [GAN, ADMIN, MARSHAL] as PageViewer[]) assert.equal(mayScore(SHEET(), viewer), false);

  // Match play (11): an official's phone always — a match is theirs to enter before it is even drawn.
  for (const tn of [CUP(), CUP({ mp: { matches: {} } }), DRAW()]) {
    assert.equal(mayScore(tn, ADMIN), true);
    assert.equal(mayScore(tn, MARSHAL), true);
    for (const viewer of [null, undefined, { id: '' }] as PageViewer[]) assert.equal(mayScore(tn, viewer), false);
  }
  // A member's where some match fields them — being on a team's roster is not yet that —
  const fielded = { m1: { id: 'm1', sessionId: 's1', number: 1, players: { a: ['u_gan'], b: ['u_tem'] } } };
  assert.equal(mayScore(CUP(), GAN), false, 'on the roster, in no match');
  assert.equal(mayScore(CUP({ mp: { matches: fielded } }), GAN), true);
  assert.equal(mayScore(CUP({ mp: { matches: fielded } }), NOBODY), false);
  assert.equal(mayScore(DRAW(), GAN), true);
  assert.equal(mayScore(DRAW(), NOBODY), false);
  // told, as on a board, by the id on an entry kept under an older key —
  const older = { roster: { p_old: { name: 'Цэнд Болд', userId: 'u_none', teamId: 'a' } }, matches: { m1: { ...fielded.m1, players: { a: ['p_old'], b: ['u_tem'] } } } };
  assert.equal(mayScore(CUP({ mp: older }), NOBODY), true);
  // or where a match names them its scorer, in whichever match that is.
  const named = { m1: fielded.m1, m2: { id: 'm2', sessionId: 's1', number: 2, scorerIds: { u_none: true } } };
  assert.equal(mayScore(CUP({ mp: { matches: named } }), NOBODY), true);
  assert.equal(mayScore(CUP({ mp: { matches: named } }), { ...NOBODY, id: 'u_other' }), false);
  // A cup that was set up for stroke play first, and still holds that field: it lists nobody.
  assert.equal(mayScore(CUP({ sp: { players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan' } } } }), GAN), false);
});

test('when the board last changed: the time today, the day before that', () => {
  const tn = OPEN({ updatedAt: R2 + 16 * HOUR + 5 * MIN });
  assert.equal(board(tn, { now: R2 + 17 * HOUR }).updated, 'Сүүлд шинэчилсэн: 16:05');
  assert.equal(board(tn, { now: R2 + 30 * HOUR }).updated, 'Сүүлд шинэчилсэн: 8-р сарын 22');
  assert.equal(board(tn, { now: day('2027-01-02') }).updated, 'Сүүлд шинэчилсэн: 2026 оны 8-р сарын 22');
  for (const updatedAt of [undefined, null, 0, '', 'yesterday', NaN]) assert.equal(board(OPEN({ updatedAt }), { now: R2 }).updated, null, String(updatedAt));
});

test('the board in English', () => {
  setLang('en');
  try {
    const b = board(DRAWN({ spDivisions: 'gender', cutAfterRound: 2, cutSize: 1, updatedAt: R2 + 7 * HOUR }), { now: R2 + 8 * HOUR, lang: 'en', net: true });
    assert.deepEqual(b.columns, { total: 'TOT', thru: 'THRU', rounds: ['R1', 'R2'] });
    assert.deepEqual(b.divisions.map(d => d.label), ['All', 'M', 'W']);
    assert.deepEqual(b.tables.map(x => [x.heading, x.who]), [['Male', 'PLAYER · 3'], ['Female', 'PLAYER · 1']]);
    assert.deepEqual(b.mine && [b.mine.caption, b.mine.totalLabel, b.mine.thruLabel], ['Your position · M', 'TOT', 'THRU']);
    assert.deepEqual(b.door, { route: entry('tn_open', 2, { gid: 'g_2_b', pid: 'u_gan' }), opens: 'Opens at 09:10' });
    assert.equal(b.updated, 'Last updated: 07:00');
    assert.equal(rowsOf(b).find(r => r.mine)?.sub, 'HCP 8');
    assert.equal(lines(b, 0).find(l => l.startsWith('——')), '—— CUT LINE · top 1');
    assert.equal(board(SCRAMBLE(), { now: day('2026-07-11') + HOUR, lang: 'en' }).tables[0].who, 'TEAM · 3');
    const pts = board(OPEN({ spScoring: 'stableford' }), { now: R2 + 12 * HOUR, lang: 'en' });
    assert.deepEqual([pts.label, pts.columns.total], ['Stableford · Net', 'pts']);
    assert.equal(board(CUT_MADE(), { now: R2 + 12 * HOUR, lang: 'en' }).tables[0].rows[3].kind === 'cut' && line(board(CUT_MADE(), { now: R2 + 12 * HOUR, lang: 'en' }).tables[0].rows[3]), '—— Missed cut · top 3');
  } finally {
    setLang('mn');
  }
});

// ---- Under the board ----

test('the sponsors: the organiser’s order, a mark a phone can draw or the name in its place', () => {
  const tn = OPEN({
    sponsors: [
      { name: ' Golomt Bank ', logo: PNG, link: 'golomt.mn/open' },
      { name: 'Vector Co', logo: SVG, link: 'https://vector.mn' },
      { logo: SVG, link: 'https://nameless.mn' },
      { name: 'Plain', link: 'javascript:alert(1)' },
      { name: '', logo: 'nope' },
      { logo: PNG },
    ],
  });
  assert.deepEqual(underBoard(tn, 'live', { t }).sponsors, [
    { key: '0:Golomt Bank', name: 'Golomt Bank', logo: PNG, link: 'https://golomt.mn/open' },
    // An SVG gives way to the name beside it.
    { key: '1:Vector Co', name: 'Vector Co', logo: null, link: 'https://vector.mn' },
    // …and with no name beside it, the sponsor has nothing to be shown by: left out. An address that is none is no link.
    { key: '3:Plain', name: 'Plain', logo: null, link: null },
    { key: '4:', name: '', logo: PNG, link: null },
  ]);
  assert.deepEqual(underBoard(OPEN(), 'live', { t }).sponsors, []);
  // The results' page shows the same sponsors, whatever the tournament's state.
  assert.deepEqual(sponsorsOf(tn), underBoard(tn, 'final', { t }).sponsors);
  assert.equal(sponsorsOf(tn).length, 4);
  assert.deepEqual(sponsorsOf(OPEN()), []);
  // The database hands a list back as an object once something was taken out of it.
  assert.deepEqual(underBoard(OPEN({ sponsors: { 1: { name: 'B' }, 3: { name: 'D' } } }), 'live', { t }).sponsors.map(s => s.name), ['B', 'D']);
  // The same name twice is two sponsors, each with a key of its own.
  assert.deepEqual(underBoard(OPEN({ sponsors: [{ name: 'A' }, { name: 'A' }] }), 'live', { t }).sponsors.map(s => s.key), ['0:A', '1:A']);
});

test('the way to the results: once there is somebody to name, saying how far the tournament has got', () => {
  // The app's own page of results (08).
  const open = { pathname: '/play/results/[id]', params: { id: 'tn_open' } };
  assert.deepEqual(underBoard(OPEN(), 'live', { t }).results, { route: open, sub: '2-р тойргийн байдлаар · хуваалцах' });
  assert.deepEqual(underBoard(OPEN({ scores: ALL_IN() }), 'final', { t }).results, { route: open, sub: 'Албан ёсны дүн · хуваалцах' });
  // Over with nobody on the board: the page of results is still the place to look.
  assert.deepEqual(underBoard(OPEN({ scores: {} }), 'final', { t }).results?.sub, 'Албан ёсны дүн · хуваалцах');
  // A tournament of one round has no round to count while it is played.
  assert.equal(underBoard(SCRAMBLE(), 'live', { t }).results?.sub, 'Явагдаж байна · хуваалцах');
  // Nobody to name yet.
  assert.equal(underBoard(OPEN({ scores: {} }), 'live', { t }).results, null);
  assert.equal(underBoard(OPEN(), 'upcoming', { t }).results, null);
  assert.equal(underBoard({ ...OPEN(), id: 'a/b' }, 'live', { t }).results, null);
});

test('how far the results have got, in a word: the round a board is at, and no round where there is none to count', () => {
  // A board over more rounds than one is at a round while it is played: the one the field is in.
  assert.equal(resultsStage(OPEN(), 'live', true, t), '2-р тойргийн байдлаар');
  assert.equal(resultsStage(OPEN({ scores: { u_gan: { 1: card(0, 9) } } }), 'live', true, t), '1-р тойргийн байдлаар');
  // One round has none to count, and matches have no rounds at all — whatever number their record names.
  assert.equal(resultsStage(SCRAMBLE(), 'live', true, t), 'Явагдаж байна');
  assert.equal(resultsStage(OPEN(), 'live', false, t), 'Явагдаж байна');
  assert.equal(resultsStage(CUP({ rounds: 2 }), 'live', false, t), 'Явагдаж байна');
  // Over, and still to come: the same word whatever is played.
  for (const tn of [OPEN(), SCRAMBLE(), CUP()]) {
    for (const board of [true, false]) {
      assert.equal(resultsStage(tn, 'final', board, t), 'Албан ёсны дүн');
      assert.equal(resultsStage(tn, 'upcoming', board, t), 'Удахгүй');
    }
  }
});

test('a member can ask to be told until the tournament is over', () => {
  assert.equal(underBoard(OPEN(), 'upcoming', { t }).canSubscribe, true);
  assert.equal(underBoard(OPEN(), 'live', { t }).canSubscribe, true);
  assert.equal(underBoard(OPEN(), 'final', { t }).canSubscribe, false);
  // What the wish brings: a round's draw when it is published; in match play, each match as it finishes.
  assert.equal(underBoard(OPEN(), 'live', { t }).subscribeSub, 'Хуваарь зарлагдахад мэдэгдэл очно');
  assert.equal(underBoard(CUP(), 'live', { t }).subscribeSub, 'Матч дуусах бүрд мэдэгдэл очно');
  assert.equal(underBoard(DRAW(), 'upcoming', { t }).subscribeSub, 'Матч дуусах бүрд мэдэгдэл очно');
});

test('under a match-play tournament’s matches: a cup’s results are its teams and its sessions', () => {
  const cup = { route: { pathname: '/play/results/[id]', params: { id: 'tn_cup' } }, sub: 'Багийн оноо, session бүрийн матч · хуваалцах' };
  // From the cup's first day, once a match is drawn: the two teams are there to name, whatever the score.
  assert.deepEqual(underBoard(CUP(), 'live', { t }).results, cup);
  assert.deepEqual(underBoard(CUP(), 'final', { t }).results, cup);
  assert.equal(underBoard(CUP(), 'upcoming', { t }).results, null);
  // Nothing drawn, there is nobody to name until it is over — and then the results are whatever board its record
  // holds, not two teams and their sessions.
  assert.equal(underBoard(CUP({ mp: { matches: {} } }), 'live', { t }).results, null);
  assert.equal(underBoard(CUP({ mp: { matches: {} } }), 'final', { t }).results?.sub, 'Албан ёсны дүн · хуваалцах');
  // Nobody is winning a draw of singles while it is played; over, it has a champion, and its results are a board's kind.
  assert.equal(underBoard(DRAW(), 'live', { t }).results, null);
  assert.deepEqual(underBoard(DRAW(), 'final', { t }).results, { route: { pathname: '/play/results/[id]', params: { id: 'tn_draw' } }, sub: 'Албан ёсны дүн · хуваалцах' });
  // The sponsors are the tournament's, whatever is played.
  assert.deepEqual(underBoard(CUP({ sponsors: [{ name: 'Khan Bank' }] }), 'live', { t }).sponsors, [{ key: '0:Khan Bank', name: 'Khan Bank', logo: null, link: null }]);
});

test('under the board in English', () => {
  setLang('en');
  try {
    assert.equal(underBoard(OPEN(), 'live', { t }).results?.sub, 'As of round 2 · share');
    assert.equal(underBoard(OPEN({ scores: ALL_IN() }), 'final', { t }).results?.sub, 'Official · share');
    assert.equal(underBoard(SCRAMBLE(), 'live', { t }).results?.sub, 'In play · share');
    assert.equal(underBoard(CUP(), 'live', { t }).results?.sub, 'Team points, each session’s matches · share');
    assert.equal(resultsStage(OPEN(), 'upcoming', true, t), 'Upcoming');
  } finally {
    setLang('mn');
  }
});

// ---- The draw ----

test('the draw of the round whose day it is: each flight’s number, tee time and players, the member’s own marked', () => {
  const s = scheduleTab(DRAWN({ scores: {} }), { viewer: GAN, now: R1 + 7 * HOUR, t });
  assert.deepEqual(s, {
    rounds: [{ n: 1, label: 'R1', on: true }, { n: 2, label: 'R2', on: false }],
    round: 1,
    title: 'Хуваарь · R1',
    flights: [
      {
        gid: 'g_1_a', title: '1-р флайт', teeTime: '08:00', from: null, mine: true, enter: entry('tn_open', 1, { gid: 'g_1_a' }), division: null,
        players: [
          { key: 'u_gan', name: 'Ганболд Бат', hcp: 'HCP 8', division: null },
          { key: 'u_tem', name: 'Тэмүүлэн Дорж', hcp: 'HCP 12', division: null },
        ],
      },
      {
        gid: 'g_1_b', title: '2-р флайт', teeTime: '08:10', from: null, mine: false, enter: null, division: null,
        players: [
          { key: 'u_enkh', name: 'Энхжин Сараа', hcp: 'HCP 20', division: null },
          { key: 'p_guest', name: 'John Smith', hcp: null, division: null },
        ],
      },
    ],
    door: { route: entry('tn_open', 1, { gid: 'g_1_a', pid: 'u_gan' }), opens: '08:00-д нээгдэнэ' },
  });
});

test('a round off two tees: the hole each flight starts from, in the order of their numbers', () => {
  const s = scheduleTab(DRAWN(), { viewer: GAN, now: R2 + 8 * HOUR, t });
  assert.deepEqual([s.round, s.title], [2, 'Хуваарь · R2']);
  assert.deepEqual(s.flights.map(f => [f.gid, f.title, f.teeTime, f.from, f.mine]), [
    ['g_2_a', '1-р флайт', '09:00', '10-р нүхнээс', false],
    ['g_2_b', '2-р флайт', '09:10', '1-р нүхнээс', true],
  ]);
  assert.deepEqual(s.rounds.map(r => r.on), [false, true]);
  assert.deepEqual(s.door, { route: entry('tn_open', 2, { gid: 'g_2_b', pid: 'u_gan' }), opens: '09:10-д нээгдэнэ' });
});

test('a flight says only what the draw says of it: no start hole, none written', () => {
  const tn = DRAWN();
  delete tn.sp.groups![2].g_2_a.startHole;
  const s = scheduleTab(tn, { viewer: GAN, now: R2 + 8 * HOUR, t });
  assert.deepEqual(s.flights.map(f => f.from), [null, '1-р нүхнээс']);
});

test('the round the member chose is shown, while the tournament has that many', () => {
  const first = scheduleTab(DRAWN(), { viewer: GAN, now: R2 + 8 * HOUR, chosen: 1, t });
  assert.deepEqual([first.round, first.title, first.rounds.map(r => r.on)], [1, 'Хуваарь · R1', [true, false]]);
  assert.deepEqual(first.flights.map(f => f.from), [null, null]);
  // A flight that is in is still its players' to open — to put a stroke right: nothing locks a round, here or in V1.
  assert.deepEqual(first.flights.map(f => [f.gid, f.mine, f.enter]), [['g_1_a', true, entry('tn_open', 1, { gid: 'g_1_a' })], ['g_1_b', false, null]]);
  // The member's own way stays today's.
  assert.deepEqual(first.door?.route, entry('tn_open', 2, { gid: 'g_2_b', pid: 'u_gan' }));
  for (const chosen of [0, 3, -1, NaN, null, undefined]) assert.equal(scheduleTab(DRAWN(), { viewer: GAN, now: R2 + 8 * HOUR, chosen, t }).round, 2, String(chosen));
});

test('a tournament of one round names no round over its draw, as its head names none', () => {
  const tn = DRAWN({ rounds: 1, endDate: '', scores: {} });
  delete tn.sp.groups![2];
  const s = scheduleTab(tn, { viewer: GAN, now: R1 + 7 * HOUR, t });
  assert.deepEqual([s.round, s.title, s.rounds], [1, 'Хуваарь', []]);
  assert.deepEqual(s.flights.map(f => f.title), ['1-р флайт', '2-р флайт']);
  // Two rounds of which one is drawn: no round to choose, and the title says which this is.
  const half = DRAWN({ scores: {} });
  delete half.sp.groups![2];
  const one = scheduleTab(half, { viewer: GAN, now: R1 + 7 * HOUR, t });
  assert.deepEqual([one.round, one.title, one.rounds], [1, 'Хуваарь · R1', []]);
});

test('whose strokes a flight’s are to enter: its own players’, an admin’s and a marshal’s for every one', () => {
  const ways = (viewer: PageViewer) => scheduleTab(DRAWN(), { viewer, now: R2 + 8 * HOUR, t }).flights.map(f => f.enter);
  const a = entry('tn_open', 2, { gid: 'g_2_a' });
  const b = entry('tn_open', 2, { gid: 'g_2_b' });
  assert.deepEqual(ways(GAN), [null, b]);
  assert.deepEqual(ways(ENKH), [a, null]);
  assert.deepEqual(ways({ ...NOBODY, role: 'admin' }), [a, b]);
  assert.deepEqual(ways({ ...NOBODY, role: 'marshal' }), [a, b]);
  assert.deepEqual(ways({ ...NOBODY, role: 'member' }), [null, null]);
  assert.deepEqual(ways(NOBODY), [null, null]);
  assert.deepEqual(ways(null), [null, null]);
  const out = scheduleTab(DRAWN(), { viewer: null, now: R2 + 8 * HOUR, t });
  assert.deepEqual([out.flights.some(f => f.mine), out.door], [false, null]);
});

test('an official’s «Хуваарь» reads a flight as often whatever the size of the field: twice the flights, twice the reading', () => {
  // One round of `n` flights of two, each counting how often its players are read.
  const round = (n: number) => {
    const tn = OPEN({ rounds: 1, endDate: '2026-08-21', scores: {} });
    const players: Roster = {};
    const flights: Record<string, Record<string, unknown>> = {};
    let reads = 0;
    for (let g = 1; g <= n; g++) {
      const gid = `g_1_${g}`;
      const inIt: Record<string, boolean> = {};
      for (const k of [1, 2]) {
        players[`p_${g}_${k}`] = { name: `Тоглогч ${g}-${k}`, groups: { 1: gid } };
        inIt[`p_${g}_${k}`] = true;
      }
      flights[gid] = Object.defineProperty({ number: g, teeTime: '08:00' }, 'players', { get() { reads += 1; return inIt; }, enumerable: true });
    }
    tn.sp.players = players;
    tn.sp.groups = { 1: flights };
    return { tn, reads: () => reads };
  };
  for (const role of ['admin', 'marshal']) {
    const twenty = round(20);
    const forty = round(40);
    const ways = (r: ReturnType<typeof round>) => scheduleTab(r.tn, { viewer: { ...NOBODY, role }, now: R1 + 7 * HOUR, t }).flights.filter(f => f.enter).length;
    assert.deepEqual([ways(twenty), ways(forty)], [20, 40], role);
    assert.ok(twenty.reads() > 0);
    assert.equal(forty.reads(), 2 * twenty.reads(), `${role}: ${twenty.reads()} readings of twenty flights, ${forty.reads()} of forty`);
  }
});

test('in divisions: a flight of one says which, one mixed by hand says each player’s', () => {
  const s = scheduleTab(DRAWN({ spDivisions: 'gender', scores: {} }), { viewer: GAN, now: R1 + 7 * HOUR, t });
  assert.deepEqual(s.flights.map(f => [f.division, f.players.map(p => p.division)]), [
    ['Эрэгтэй', [null, null]],
    // The guest has no division set, and stands with the men.
    [null, ['Эм', 'Эр']],
  ]);
});

test('no draw yet: no flights, no rounds to choose between', () => {
  const s = scheduleTab(OPEN(), { viewer: GAN, now: R2 + 8 * HOUR, t });
  assert.deepEqual([s.rounds, s.flights, s.round], [[], [], 2]);
  assert.deepEqual(s.door, { route: entry('tn_open', 2, { pid: 'u_gan' }), opens: null });
  // One round drawn: nothing to choose between.
  const tn = DRAWN({ scores: {} });
  delete tn.sp.groups![2];
  assert.deepEqual(scheduleTab(tn, { viewer: GAN, now: R1 + 7 * HOUR, t }).rounds, []);
  // A record from before scores were kept in the app has no draw.
  const sheet = scheduleTab(SHEET(), { viewer: GAN, now: day('2025-09-13') + 10 * HOUR, t });
  assert.deepEqual([sheet.rounds, sheet.flights, sheet.door, sheet.round], [[], [], null, 1]);
});

test('a draw a hand has been at: what a flight lacks is not written, and a player the roster lost goes by their key', () => {
  const tn = DRAWN({ scores: {} });
  const flights = tn.sp.groups![1];
  flights.g_1_a.number = 0;
  delete flights.g_1_b.number;
  delete flights.g_1_b.teeTime;
  flights.g_1_b.players = { u_gone: true };
  flights['g 1 c'] = { number: 3, teeTime: '08:20', players: { u_enkh: true } };
  tn.sp.players.u_tem = { ...tn.sp.players.u_tem, hcp: 'scratch' };
  const s = scheduleTab(tn, { viewer: { ...NOBODY, role: 'admin' }, now: R1 + 7 * HOUR, t });
  assert.deepEqual(s.flights.map(f => [f.gid, f.title, f.teeTime, f.enter, f.players.map(p => [p.name, p.hcp])]), [
    // A flight whose every player the roster has lost is shown, and has nothing to enter.
    ['g_1_b', 'Флайт', '', null, [['u_gone', null]]],
    ['g_1_a', '0-р флайт', '08:00', entry('tn_open', 1, { gid: 'g_1_a' }), [['Ганболд Бат', 'HCP 8'], ['Тэмүүлэн Дорж', null]]],
    // A flight whose key could not stand in an address of V1's is entered like any other.
    ['g 1 c', '3-р флайт', '08:20', entry('tn_open', 1, { gid: 'g 1 c' }), [['Энхжин Сараа', 'HCP 20']]],
  ]);
});

test('the draw in English', () => {
  setLang('en');
  try {
    const s = scheduleTab(DRAWN({ spDivisions: 'gender', scores: {} }), { viewer: GAN, now: R1 + 7 * HOUR, t });
    assert.equal(s.title, 'Schedule · R1');
    assert.deepEqual(s.flights.map(f => f.title), ['Flight 1', 'Flight 2']);
    assert.deepEqual(scheduleTab(DRAWN(), { viewer: GAN, now: R2 + 8 * HOUR, t }).flights.map(f => f.from), ['from hole 10', 'from hole 1']);
    assert.deepEqual(s.flights.map(f => [f.division, f.players.map(p => p.division)]), [['Male', [null, null]], [null, ['W', 'M']]]);
    assert.equal(s.door?.opens, 'Opens at 08:00');
  } finally {
    setLang('mn');
  }
});

// ---- The facts ----

const FULL = () => OPEN({
  city: 'Улаанбаатар', tee: 'blue', rating: 71.9, slope: 133, womenTee: 'red', womenRating: 69.1, womenSlope: 122,
  spDivisions: 'gender', cutAfterRound: 1, cutSize: 2, description: '  Two rounds.\nShotgun on the second day.  ',
  updatedAt: R2 + 9 * HOUR, guide: { text: ' Local rules apply. ', image: PNG },
});
const pairs = (rows: { label: string; value: string }[]) => rows.map(r => [r.label, r.value]);

test('the facts of a tournament with everything filled in', () => {
  const i = infoTab(FULL(), { now: R2 + 17 * HOUR, t });
  assert.deepEqual(pairs(i.rows), [
    ['Байршил', 'Sky Resort Golf Club · Улаанбаатар'],
    ['Огноо', '8-р сарын 21–22'],
    ['Хэлбэр', 'Stroke play'],
    ['Талбай', 'Sky Resort Golf Club'],
    ['Tee', 'Blue · 71.9/133'],
    ['Эмэгтэй tee', 'Red (L) · 69.1/122'],
    ['Пар', '72'],
    ['Нүх', '36'],
    ['Онооны систем', 'Цохилт (пар харьцангуй)'],
    ['Cut хийх тойрог', '1-р тойрог · эхний 2'],
    ['Ангилал', 'Эрэгтэй / Эмэгтэй'],
    ['Тоглогчид', '4'],
  ]);
  assert.equal(i.description, 'Two rounds.\nShotgun on the second day.');
  assert.deepEqual(i.guide, { text: 'Local rules apply.', image: PNG });
  assert.equal(i.updated, 'Сүүлд шинэчилсэн: 09:00');
  // Players each on their own ball: no format's rulebook. The way to V1's page names nothing.
  assert.equal(i.rules, null);
  assert.deepEqual(i.web, { path: '/tournament/tn_open' });
});

test('a team format’s rulebook is under the facts: its own block, behind its title', () => {
  const rules = (tn: Tournament) => infoTab(tn, { now: R2, t }).rules;
  const shape = (tn: Tournament) => [rules(tn)?.lead.length, rules(tn)?.sections.map(s => [s.title.split(' ')[0], s.blocks.length > 2])];
  // V1's page has the rules of the three team formats (tnTeamRulesHTML), whatever else the record says.
  assert.deepEqual(shape(SCRAMBLE()), [0, [['SCRAMBLE', true]]]);
  assert.deepEqual(shape(OPEN({ format: 'fourball' })), [0, [['FOURBALL', true]]]);
  assert.deepEqual(shape(OPEN({ format: 'foursome' })), [0, [['FOURSOMES', true]]]);
  // The shared reading's own document, the same one each time: a tile that draws it is not handed a new one every minute.
  assert.equal(rules(SCRAMBLE()), tournamentRules({ format: 'scramble' }));
  assert.equal(rules(SCRAMBLE()), rules(SCRAMBLE({ spTeamSize: 4, name: 'Another' })));
  // The rulebook is the club's words: the same in English.
  setLang('en');
  try {
    assert.equal(infoTab(SCRAMBLE(), { now: R2, t, lang: 'en' }).rules, rules(SCRAMBLE()));
  } finally {
    setLang('mn');
  }
  // Stroke play and Stableford, each player on their own ball, have no rulebook; nor has a board that was typed in.
  assert.equal(rules(OPEN()), null);
  assert.equal(rules(OPEN({ format: 'stroke', scoring: 'stableford' })), null);
  assert.equal(rules(OPEN({ format: 'Scramble' })), null);
  assert.equal(rules(OPEN({ format: ['scramble'] })), null);
  assert.equal(rules(OPEN({ format: 'constructor' })), null);
  assert.equal(rules(SHEET()), null);
  assert.equal(rules({ id: 'tn_bare' }), null);
  // The way to V1's page names nothing for any of them.
  for (const tn of [SCRAMBLE(), OPEN({ format: 'fourball' }), OPEN(), SHEET()]) assert.deepEqual(infoTab(tn, { now: R2, t }).web, { path: `/tournament/${tn.id}` });
});

test('a fact the record has nothing for is left out', () => {
  const i = infoTab({ id: 'tn_bare' }, { now: R2, t });
  // Stroke play is what a record that names no format is.
  assert.deepEqual(pairs(i.rows), [['Онооны систем', 'Цохилт (пар харьцангуй)']]);
  assert.deepEqual([i.description, i.guide, i.updated], ['', null, null]);
  assert.deepEqual(pairs(infoTab(OPEN({ venue: '', par: '', course: '' }), { now: R2, t }).rows), [
    ['Огноо', '8-р сарын 21–22'], ['Хэлбэр', 'Stroke play'], ['Нүх', '36'], ['Онооны систем', 'Цохилт (пар харьцангуй)'], ['Тоглогчид', '4'],
  ]);
  assert.equal(infoTab({ ...OPEN(), id: 'a/b' }, { now: R2, t }).web, null);
});

test('a long name leads the facts whole, for the head may have to cut it', () => {
  const first = (name: unknown) => infoTab(OPEN({ name }), { now: R2, t }).rows[0];
  const long = 'Монголын гольфын холбооны ерөнхийлөгчийн нэрэмжит улсын аварга шалгаруулах тэмцээн 2026';
  assert.deepEqual(first(long), { label: 'Тэмцээний нэр', value: long });
  assert.deepEqual(first(`  ${long}  `), { label: 'Тэмцээний нэр', value: long });
  // One letter over what the head sets in its full size is long; that many is not.
  assert.equal(LONG_NAME, 26);
  assert.deepEqual(first('А'.repeat(27)), { label: 'Тэмцээний нэр', value: 'А'.repeat(27) });
  for (const name of ['А'.repeat(26), 'Хаврын цом 2026', '', null, 7, `${' '.repeat(30)}Цом`]) assert.equal(first(name).label, 'Байршил', String(name));
  assert.equal(pageHead(OPEN({ name: long }), { now: R2, t }).name, long);
  setLang('en');
  try {
    assert.equal(first(long).label, 'Tournament name');
  } finally {
    setLang('mn');
  }
});

test('what the kind adds: Stableford, the women on the main tee, a cut with no size, the size of a team', () => {
  const rowOf = (tn: Tournament, label: string) => infoTab(tn, { now: R2, t }).rows.find(r => r.label === label)?.value;
  assert.equal(rowOf(OPEN({ spScoring: 'stableford' }), 'Онооны систем'), 'Stableford');
  assert.equal(rowOf(OPEN({ tee: 'blue', spDivisions: 'gender' }), 'Эмэгтэй tee'), 'үндсэн tee-тэй адил');
  assert.equal(rowOf(OPEN({ tee: 'blue' }), 'Эмэгтэй tee'), undefined);
  // A tee the tournament has no numbers of its own for is the course list's.
  assert.equal(rowOf(OPEN({ tee: 'white' }), 'Tee'), 'White · 69.4/127');
  assert.equal(rowOf(OPEN({ cutAfterRound: 1 }), 'Cut хийх тойрог'), '1-р тойрог');
  assert.equal(rowOf(OPEN({ cutSize: 8 }), 'Cut хийх тойрог'), undefined);
  assert.equal(rowOf(OPEN({ cutAfterRound: 'x', cutSize: 8 }), 'Cut хийх тойрог'), undefined);
  // Match play is not scored in strokes or points.
  assert.equal(rowOf(CUP(), 'Онооны систем'), undefined);
  assert.equal(rowOf(SCRAMBLE(), 'Багийн хэмжээ'), '2 хүн');
  assert.equal(rowOf(SCRAMBLE({ spTeamSize: 4 }), 'Багийн хэмжээ'), '4 хүн (нэг флайт = нэг баг)');
  assert.equal(rowOf(OPEN(), 'Багийн хэмжээ'), undefined);
  // The field is counted in people: three teams of two are six.
  assert.equal(rowOf(SCRAMBLE(), 'Тоглогчид'), '6');
  // A field still to be filled says how many it takes.
  assert.equal(rowOf({ id: 'tn_max', format: 'stroke', startDate: '2026-10-03', maxPlayers: 48 }, 'Тоглогчид'), '48');
});

test('match play’s facts: counted in rounds, with the cup’s city, and the format’s rulebook', () => {
  const rowOf = (tn: Tournament, label: string) => infoTab(tn, { now: CUP_DAY, t }).rows.find(r => r.label === label)?.value;
  assert.equal(rowOf(DRAW({ rounds: 3 }), 'Тойрог'), '3');
  assert.equal(rowOf(CUP({ rounds: 2 }), 'Тойрог'), '2');
  assert.equal(rowOf(DRAW({ rounds: 3 }), 'Нүх'), undefined);
  // A record that keeps no count of rounds has no row; stroke play is counted in holes.
  assert.equal(rowOf(DRAW(), 'Тойрог'), undefined);
  assert.equal(rowOf(OPEN(), 'Тойрог'), undefined);
  assert.equal(rowOf(CUP(), 'Хэлбэр'), 'Ryder Cup');
  assert.equal(rowOf(DRAW(), 'Хэлбэр'), 'Match play');
  // The city a cup's head has no room for.
  assert.equal(rowOf(CUP({ city: 'Улаанбаатар' }), 'Байршил'), 'Chinggis Khaan Golf Course · Улаанбаатар');
  // A cup's rulebook is the club's M Cup document: its opening lines, then the four formats and two parts more, each behind its title.
  const cup = infoTab(CUP(), { now: CUP_DAY, t }).rules;
  assert.equal(cup, tournamentRules({ format: 'ryder' }));
  assert.deepEqual([cup?.lead.length, cup?.sections.map(s => s.title.split(' ').slice(0, 2).join(' '))],
    [6, ['1. FOURBALL', '2. FOURSOMES', '3. SINGLES', '4. PLAYOFF', 'Match play-ийн', 'Гол зарчим']]);
  // A draw between two teams is a cup too, and a plain draw has the match play primer: a few lines, nothing folded.
  assert.equal(infoTab({ ...DRAW(), mp: { teams: { a: { name: 'A' }, b: { name: 'B' } } } }, { now: CUP_DAY, t }).rules, cup);
  const draw = infoTab(DRAW(), { now: CUP_DAY, t }).rules;
  assert.equal(draw, tournamentRules({ format: 'match' }));
  assert.deepEqual([draw?.lead.map(b => b.kind), draw?.sections], [['text', 'item', 'item', 'item', 'item', 'item', 'item'], []]);
  assert.deepEqual(infoTab(CUP(), { now: CUP_DAY, t }).web, { path: '/tournament/tn_cup' });
  assert.deepEqual(infoTab(DRAW(), { now: CUP_DAY, t }).web, { path: '/tournament/tn_draw' });
});

test('the «Удирдамж»: its text, a picture a phone can draw, or both', () => {
  const guideOf = (guide: unknown) => infoTab(OPEN({ guide }), { now: R2, t }).guide;
  assert.deepEqual(guideOf({ text: 'Rules' }), { text: 'Rules', image: null });
  assert.deepEqual(guideOf({ image: PNG }), { text: '', image: PNG });
  assert.deepEqual(guideOf({ text: 'Rules', image: SVG }), { text: 'Rules', image: null });
  for (const none of [undefined, null, {}, { text: '   ' }, { image: SVG }, { image: 'https://ubgolf.club/rules.png' }, 'Rules']) assert.equal(guideOf(none), null, JSON.stringify(none));
});

test('the facts in English', () => {
  setLang('en');
  try {
    const i = infoTab(FULL(), { now: R2 + 30 * HOUR, t, lang: 'en' });
    assert.deepEqual(pairs(i.rows), [
      ['Location', 'Sky Resort Golf Club · Улаанбаатар'],
      ['Date', 'Aug 21–22'],
      ['Format', 'Stroke play'],
      ['Course', 'Sky Resort Golf Club'],
      ['Tee', 'Blue · 71.9/133'],
      ['Women’s tee', 'Red (L) · 69.1/122'],
      ['Par', '72'],
      ['Holes', '36'],
      ['Scoring', 'Strokes (to par)'],
      ['Cut after round', 'Round 1 · top 2'],
      ['Divisions', 'Men / Women'],
      ['Field', '4'],
    ]);
    assert.equal(i.updated, 'Last updated: Aug 22');
    assert.equal(infoTab(OPEN({ tee: 'blue', spDivisions: 'gender' }), { now: R2, t, lang: 'en' }).rows.find(r => r.label === 'Women’s tee')?.value, 'same as the main tee');
    assert.equal(infoTab(SCRAMBLE(), { now: R2, t, lang: 'en' }).rows.find(r => r.label === 'Team size')?.value, '2 players');
  } finally {
    setLang('mn');
  }
});
