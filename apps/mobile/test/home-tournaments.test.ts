import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import type { Tournament } from '../src/data/tournaments.ts';
import { homeTournaments } from '../src/home/home-tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { tournamentRow } from '../src/play/tournaments-model.ts';

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const HOUR = 3600000;
const DAY = 24 * HOUR;

const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };

const PARS = coursePars('sky') as Record<number, number>;
const card = (toPar = 0, upto = 18) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));

// Stroke play over two rounds at Sky Resort, 21 and 22 August 2026; the second round on the course.
const OPEN = (extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_1786000000000_open', name: 'UB Open', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22',
  sp: {
    players: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem' },
      p_guest: { name: 'John Smith' },
    },
    scores: { u_gan: { 1: card(-2), 2: card(1, 12) }, u_tem: { 1: card(-3), 2: card(0, 9) }, p_guest: { 1: card(-1), 2: card(0, 9) } },
  },
  ...extra,
});

// A cup on its first day, one match decided, one on the course.
const holes = (...results: string[]) => Object.fromEntries(results.map((r, i) => [i + 1, r]));
const CUP = (): Tournament => ({
  id: 'tn_1786100000000_cup', name: 'M CUP 2026', format: 'ryder', venue: 'Chinggis Khaan Golf Course',
  startDate: '2026-08-21', endDate: '2026-08-22',
  mp: {
    teams: { a: { name: 'Altai Holding', short: 'ALTAI' }, b: { name: 'Wellcom', short: 'WELLCOM' } },
    roster: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', teamId: 'a' }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', teamId: 'b' },
    },
    sessions: { s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES' } },
    matches: {
      m1: { id: 'm1', sessionId: 's1', number: 1, holes: holes(...Array(10).fill('a')) },
      m2: { id: 'm2', sessionId: 's1', number: 2, holes: holes('b', 'h') },
    },
  },
});

const on = (id: string, startDate: string, endDate = startDate, extra: Record<string, unknown> = {}): Tournament =>
  ({ id, name: id, venue: 'Sky Resort Golf Club', startDate, endDate, ...extra });

const NOON = day('2026-08-21') + 12 * HOUR;

test('nothing until the list has come, and nothing when nothing is near', () => {
  setLang('mn');
  assert.deepEqual(homeTournaments(null, { viewer: GAN, now: NOON, t }), []);
  assert.deepEqual(homeTournaments([], { viewer: GAN, now: NOON, t }), []);
  assert.deepEqual(homeTournaments([on('tn_1_far', '2026-10-01'), on('tn_2_gone', '2026-08-01')], { viewer: GAN, now: NOON, t }), []);
});

test('being played, then the next two weeks, then the last three days; three at most; none kept off the home', () => {
  setLang('mn');
  const all = [
    on('tn_5_done', '2026-08-19', '2026-08-20'), on('tn_4_next', '2026-08-28'),
    on('tn_6_hidden', '2026-08-21', '2026-08-21', { homeHidden: true }), CUP(), OPEN(),
  ];
  const rows = homeTournaments(all, { viewer: GAN, now: NOON, t });
  assert.deepEqual(rows.map(r => r.id), ['tn_1786100000000_cup', 'tn_1786000000000_open', 'tn_4_next']);
  assert.deepEqual(rows.map(r => r.mark), ['live', 'live', 'soon']);
  assert.deepEqual(homeTournaments(all.slice(0, 2), { viewer: GAN, now: NOON, t }).map(r => [r.id, r.mark]),
    [['tn_4_next', 'soon'], ['tn_5_done', 'final']]);
  // Open for registering, it says so.
  assert.equal(homeTournaments([on('tn_7_open', '2026-08-30', '2026-08-30', { registerOpen: true })], { viewer: GAN, now: NOON, t })[0].mark, 'open');
});

test('a tournament reads on the home as its row in the list reads', () => {
  setLang('mn');
  for (const lang of ['mn', 'en'] as const) {
    setLang(lang);
    for (const viewer of [GAN, NOBODY]) {
      const [cup, open] = homeTournaments([OPEN(), CUP()], { viewer, now: NOON, t, lang });
      assert.deepEqual(cup, tournamentRow(CUP(), 'live', { viewer, t, lang }));
      assert.deepEqual(open, tournamentRow(OPEN(), 'live', { viewer, t, lang }));
    }
  }
  setLang('mn');
  const [cup, open] = homeTournaments([OPEN(), CUP()], { viewer: GAN, now: NOON, t });
  // The cup as the design draws it: its day, the matches out, the two teams and their points.
  assert.equal(cup.line, '1 дэх өдөр · 1 матч явагдаж байна · 2 тоглогч');
  assert.deepEqual(cup.results.map(r => r.kind === 'cup' && [r.a.name, r.a.points, r.b.points, r.b.name, r.b.behind]), [['ALTAI', '1', '0', 'WELLCOM', true]]);
  // A board: who leads, and the member's own place.
  assert.equal(open.results[0].kind === 'board' && open.results[0].names[0].text, 'Тэмүүлэн Дорж');
  assert.deepEqual(open.mine && [open.mine.pos, open.mine.score, open.mine.thru], ['T2', '−1', 'THRU 12']);
});

test('a record from before scores were kept in the app knows the member by name', () => {
  setLang('mn');
  // Only the lines its sheet was saved with: names, and no ids. Ended yesterday, so still on the home; the member won.
  const sheet = {
    id: 'tn_1786200000000_sheet', name: 'Autumn Cup', venue: 'Mt. Bogd Golf Club', par: 72, rounds: 1,
    startDate: '2026-08-20', endDate: '2026-08-20',
    entries: [
      { name: 'Бат Ганболд', total: -2, thru: 'F', status: '', rounds: [-2] },
      { name: 'Дорж Тэмүүлэн', total: 1, thru: 'F', status: '', rounds: [1] },
    ],
  } as unknown as Tournament;
  const [row] = homeTournaments([sheet], { viewer: GAN, now: NOON, t });
  assert.equal(row.mark, 'final');
  assert.deepEqual(row.results.map(r => r.kind === 'board' && r.names.map(n => [n.text, n.mine])), [[['Бат Ганболд', true]]]);
  assert.deepEqual(row, tournamentRow(sheet, 'final', { viewer: GAN, t, lang: 'mn' }));
  const [theirs] = homeTournaments([sheet], { viewer: NOBODY, now: NOON, t });
  assert.deepEqual(theirs.results.map(r => r.kind === 'board' && r.names.map(n => n.mine)), [[false]]);
});

test('the list is read at the moment it is asked for, and so moves with the clock', () => {
  setLang('mn');
  const next = on('tn_4_next', '2026-08-28');
  assert.deepEqual(homeTournaments([next], { viewer: GAN, now: day('2026-08-14'), t }), []);
  assert.deepEqual(homeTournaments([next], { viewer: GAN, now: day('2026-08-14') + 1, t }).map(r => r.mark), ['soon']);
  assert.deepEqual(homeTournaments([next], { viewer: GAN, now: day('2026-08-28') + HOUR, t }).map(r => r.mark), ['live']);
  assert.deepEqual(homeTournaments([next], { viewer: GAN, now: day('2026-08-29') + HOUR, t }).map(r => r.mark), ['final']);
  assert.deepEqual(homeTournaments([next], { viewer: GAN, now: day('2026-08-28') + 3 * DAY, t }), []);
});
