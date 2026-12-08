import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import {
  SOON_SHOWN, cupHistory, formatName, matchAsk, matchPage, matchRoute, matchSchedule, matchScorePath, matchTab, sessionLabel,
  type MatchPage, type MatchRow, type MatchTab, type RowSide,
} from '../src/play/match-model.ts';
import type { PageViewer } from '../src/play/tournament-model.ts';

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const HOUR = 3600000;
const MIN = 60000;

// The members who look at the page: one on each team, one in neither, an official, nobody.
const GAN = { id: 'u_gan' };
const TEM = { id: 'u_tem' };
const NOBODY = { id: 'u_none' };
const ADMIN = { id: 'u_adm', role: 'admin' };
const MARSHAL = { id: 'u_mar', role: 'marshal' };

// A match as its holes decide it: one side takes the first ten of eighteen, 10 & 8; or every hole is shared, and so is the point.
const TAKEN = (side: 'a' | 'b') => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, side]));
const SHARED = () => Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, 'h']));

type Mp = NonNullable<Tournament['mp']>;
// M Cup 2026 at Sky Resort, 15 and 16 May: six a side. The first day's foursomes are over — one taken by ALTAI, one
// halved; its four-balls are out — two on the course, one stopped for a while; the second day's singles are drawn.
const SESSIONS = () => ({
  s1: { id: 's1', day: 1, number: 1, format: 'FOURSOMES', startTime: '08:00' },
  s2: { id: 's2', day: 1, number: 2, format: 'FOURBALL', startTime: '13:00' },
  s3: { id: 's3', day: 2, number: 1, format: 'SINGLES', startTime: '08:00' },
});
const MATCHES = (): Record<string, Record<string, unknown>> => ({
  m1: { id: 'm1', sessionId: 's1', number: 1, teeTime: '08:00', players: { a: ['u_gan', 'p_a2'], b: ['u_tem', 'p_b2'] }, holes: TAKEN('a') },
  m2: { id: 'm2', sessionId: 's1', number: 2, teeTime: '08:10', players: { a: ['p_a3', 'p_a4'], b: ['p_b3', 'p_b4'] }, holes: SHARED() },
  // The member's own four-ball is not the first off: the draw has it second.
  m3: { id: 'm3', sessionId: 's2', number: 3, teeTime: '13:10', players: { a: ['u_gan', 'p_a3'], b: ['u_tem', 'p_b3'] }, holes: { 1: 'b', 2: 'h' } },
  m4: { id: 'm4', sessionId: 's2', number: 4, teeTime: '13:00', players: { a: ['p_a2', 'p_a4'], b: ['p_b2', 'p_b4'] }, holes: { 1: 'a', 2: 'a', 3: 'h' } },
  m5: { id: 'm5', sessionId: 's2', number: 5, teeTime: '13:20', players: { a: ['p_a5', 'p_a6'], b: ['p_b5', 'p_b6'] }, holes: { 1: 'h' }, stateOverride: 'SUSPENDED' },
  m6: { id: 'm6', sessionId: 's3', number: 6, teeTime: '08:00', players: { a: ['p_a2'], b: ['p_b2'] } },
  m7: { id: 'm7', sessionId: 's3', number: 7, teeTime: '08:10', players: { a: ['p_a3'], b: ['p_b3'] } },
  m8: { id: 'm8', sessionId: 's3', number: 8, teeTime: '08:20', players: { a: ['p_a4'], b: ['p_b4'] } },
  m9: { id: 'm9', sessionId: 's3', number: 9, teeTime: '08:30', players: { a: ['u_gan'], b: ['u_tem'] } },
});
const CUP = ({ mp = {}, ...extra }: { mp?: Record<string, unknown>; [k: string]: unknown } = {}): Tournament => ({
  id: 'tn_cup', name: 'M Cup 2026', format: 'ryder', venue: 'Sky Resort Golf Club', startDate: '2026-05-15', endDate: '2026-05-16',
  ...extra,
  mp: {
    teams: { a: { name: 'Altai Eagles', short: 'ALTAI' }, b: { name: 'Wellcom Diesels', short: 'WELLCOM' } },
    roster: {
      u_gan: { name: 'Б. Ганболд', userId: 'u_gan', teamId: 'a' }, p_a2: { name: 'С. Мөнх-Эрдэнэ', teamId: 'a' },
      p_a3: { name: 'Д. Энхжин', teamId: 'a' }, p_a4: { name: 'Ж. Маргад', teamId: 'a' },
      p_a5: { name: 'Ч. Бат-Амгалан', teamId: 'a' }, p_a6: { name: 'О. Бат-Эрдэнэ', teamId: 'a' },
      u_tem: { name: 'Б. Тэмүүлэн', userId: 'u_tem', teamId: 'b' }, p_b2: { name: 'Б. Ундрам', teamId: 'b' },
      p_b3: { name: 'Д. Батсайхан', teamId: 'b' }, p_b4: { name: 'Б. Самдан', teamId: 'b' },
      p_b5: { name: 'О. Солонгобат', teamId: 'b' }, p_b6: { name: 'Н. Энхтуяа', teamId: 'b' },
    },
    sessions: SESSIONS(),
    matches: MATCHES(),
    ...mp,
  } as Mp,
});
// The first day, half past one: the four-balls are out.
const D1 = day('2026-05-15');
const NOW = D1 + 13 * HOUR + 30 * MIN;

// The cup level after every match — the foursomes 1 – 1, the four-balls 1.5 – 1.5 with one shared, the singles 2 – 2:
// 4.5 – 4.5 — and the playoff that settles it: three holes — the 1st, the 8th and the 9th — and then the same three again,
// one at a time, until one is won.
const DECIDED: Record<string, 'a' | 'b' | 'h'> = { m1: 'a', m2: 'b', m3: 'b', m4: 'a', m5: 'h', m6: 'a', m7: 'b', m8: 'a', m9: 'b' };
const PLAYOFF = (holes: Record<number, string> | null) => {
  const matches = Object.fromEntries(Object.entries(MATCHES()).map(([k, m]) => {
    const by = DECIDED[k];
    return [k, { ...m, stateOverride: null, holes: by === 'h' ? SHARED() : TAKEN(by) }];
  }));
  return CUP({
    mp: {
      sessions: { ...SESSIONS(), sp: { id: 'sp', day: 2, number: 2, format: 'FOURSOMES', startTime: '15:00', playoff: true, holeList: [1, 8, 9] } },
      matches: {
        ...matches,
        ...(holes ? { mp1: { id: 'mp1', sessionId: 'sp', number: 1, teeTime: '15:00', playoff: true, totalHoles: 3, holeList: [1, 8, 9], players: { a: ['u_gan', 'p_a2'], b: ['u_tem', 'p_b2'] }, holes } } : {}),
      },
    },
  });
};

// A draw of one against one, with no teams and no sessions, played off handicap: one match on the course, one decided, one to come.
const DRAW = (extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_draw', name: 'Match Play Championship', format: 'match', startDate: '2026-05-15', endDate: '2026-05-16',
  ...extra,
  mp: {
    roster: {
      u_gan: { name: 'Б. Ганболд', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Б. Тэмүүлэн', userId: 'u_tem', hcp: 15 },
      p_3: { name: 'Д. Энхжин', hcp: 10 }, p_4: { name: 'Ж. Маргад' },
    },
    matches: {
      d1: { id: 'd1', number: 1, teeTime: '08:00', players: { a: ['u_gan'], b: ['u_tem'] }, holes: { 1: 'a', 2: 'a', 3: 'h' } },
      d2: { id: 'd2', number: 2, teeTime: '08:10', players: { a: ['p_3'], b: ['p_4'] }, holes: TAKEN('b') },
      d3: { id: 'd3', number: 3, players: { a: ['u_gan'], b: ['p_3'] } },
    },
  } as Mp,
});

const seenBy = (tn: Tournament, viewer: PageViewer, now = NOW): MatchTab => {
  const out = matchTab(tn, { viewer, now, t });
  assert.ok(out, 'a match-play tournament has a Match Center');
  return out;
};
// As the WELLCOM member sees it, unless another reader is named.
const tab = (tn: Tournament, viewer: NonNullable<PageViewer> = TEM, now = NOW): MatchTab => seenBy(tn, viewer, now);
const page = (tn: Tournament, matchId: string, viewer: PageViewer = TEM, now = NOW): MatchPage => {
  const out = matchPage(tn, { viewer, matchId, now, t });
  assert.ok(out, `the tournament has the match ${matchId}`);
  return out;
};

// A row on one line: the member's own starred; each side its names — the member's marked, a side that took the match
// «+», one that lost it «−», the strokes it receives in brackets; between them what stands over the standing, the
// standing — after the team that is up, in a cup; with the pointer of a draw of singles — and the note.
const sideLine = (side: RowSide) => [
  side.names.map(n => `${n.text}${n.you ? ' (ТА)' : ''}`).join(' / ') || '—',
  side.won ? ' +' : side.lost ? ' −' : '',
  side.strokes ? ` [${side.strokes}]` : '',
].join('');
const rowLine = (r: MatchRow) => [
  `${r.mine ? '★ ' : ''}${sideLine(r.a)}`,
  r.top,
  `${r.pointer === 'a' ? '◀ ' : ''}${r.team ? `${r.team} ` : ''}${r.main}${r.pointer === 'b' ? ' ▶' : ''}${r.note ? ` (${r.note})` : ''}`,
  sideLine(r.b),
].join(' | ');
const shelfOf = (m: MatchTab, state: string) => m.shelves.find(s => s.state === state)!;
const rowsOf = (m: MatchTab, state: string) => shelfOf(m, state).chunks.flatMap(c => c.matches.map(rowLine));

// ---- Words ----

test('a format is named as the Rules of Golf name it, in a scoreboard’s capitals; one the app does not know stands as written', () => {
  assert.equal(formatName('FOURBALL', t), 'FOUR-BALL');
  assert.equal(formatName('FOURSOMES', t), 'FOURSOMES');
  assert.equal(formatName('FOURSOME', t), 'FOURSOMES');
  assert.equal(formatName('SINGLES', t), 'SINGLES');
  // However a hand wrote it.
  assert.equal(formatName(' four-ball ', t), 'FOUR-BALL');
  assert.equal(formatName('Singles', t), 'SINGLES');
  assert.equal(formatName('Greensome', t), 'Greensome');
  // A word every object answers to is no format.
  assert.equal(formatName('constructor', t), 'constructor');
  for (const none of ['', '  ', undefined, null, 7, {}]) assert.equal(formatName(none, t), '', String(none));
});

test('a session’s line: the day counted from the first, and the format; the playoff is no day’s session', () => {
  assert.equal(sessionLabel({ day: 1, number: 2, format: 'FOURBALL' }, { t }), '1 дэх өдөр — FOUR-BALL');
  assert.equal(sessionLabel({ day: 2, number: 1, format: 'SINGLES' }, { t }), '2 дахь өдөр — SINGLES');
  assert.equal(sessionLabel({ day: 2, number: 2, format: 'FOURSOMES', playoff: true }, { t }), 'Playoff — FOURSOMES');
  // The database may hand a number back as text.
  assert.equal(sessionLabel({ day: '2', format: 'SINGLES' }, { t }), '2 дахь өдөр — SINGLES');
  // What a session lacks is left out, with the dash.
  assert.equal(sessionLabel({ format: 'SINGLES' }, { t }), 'SINGLES');
  assert.equal(sessionLabel({ day: 1 }, { t }), '1 дэх өдөр');
  for (const day of [0, -1, 1.5, 'x', null]) assert.equal(sessionLabel({ day, format: 'SINGLES' }, { t }), 'SINGLES', String(day));
  assert.equal(sessionLabel({}, { t }), '');
  assert.equal(sessionLabel(null, { t }), '');
  assert.equal(sessionLabel(undefined, { t }), '');
});

// ---- Where a match's pages are ----

test('a match’s page in the app, what its address asks for, and where its holes are entered', () => {
  assert.deepEqual(matchRoute('tn_cup', 'm3'), { pathname: '/play/match/[id]', params: { id: 'tn_cup', mid: 'm3' } });
  assert.deepEqual(matchAsk({ id: 'tn_cup', mid: 'm3' }), { id: 'tn_cup', matchId: 'm3' });
  assert.equal(matchScorePath('tn_cup', 'm3'), '/score/tn_cup/m3');
  // A key V1 never made, but the database allows: a page opens by it — it is only ever compared with the keys the
  // tournament has — and it goes into an address of the site only where it can stand in one as it is.
  assert.deepEqual(matchRoute('tn_cup', 'match 3'), { pathname: '/play/match/[id]', params: { id: 'tn_cup', mid: 'match 3' } });
  assert.equal(matchScorePath('tn_cup', 'match 3'), null);
  assert.equal(matchScorePath('tn_cup', 'a+b'), '/score/tn_cup/a+b');
  for (const key of ['', 'a/b', '../x', 'm?x=1', 'm#1', 'x'.repeat(201), 7, null, undefined, ['m3']]) {
    assert.equal(matchScorePath('tn_cup', key), null, String(key));
  }
  // No match named, or one that could not be a key at all.
  for (const key of ['', 'x'.repeat(201), 7, null, undefined, ['m3']]) {
    assert.equal(matchRoute('tn_cup', key), null, String(key));
    assert.equal(matchAsk({ id: 'tn_cup', mid: key }), null, String(key));
  }
  // A tournament whose id could lead to another page has no page, and nothing is asked for it.
  for (const id of ['', 'a/b', '../admin', 'tn 1', 'tn?x=1', 'constructor', '__proto__', 'x'.repeat(81), null, undefined, 7]) {
    assert.equal(matchRoute(id, 'm3'), null, String(id));
    assert.equal(matchAsk({ id, mid: 'm3' }), null, String(id));
    assert.equal(matchScorePath(id, 'm3'), null, String(id));
  }
});

// ---- The Match Center ----

test('only match play has a Match Center', () => {
  assert.equal(matchTab({ id: 'tn_open', format: 'stroke', sp: { players: {}, scores: {} } }, { viewer: TEM, now: NOW, t }), null);
  assert.equal(matchTab({ id: 'tn_x' }, { viewer: TEM, now: NOW, t }), null);
  assert.equal(tab(CUP()).kind, 'cup');
  assert.equal(tab(DRAW()).kind, 'singles');
});

test('the member’s own line: their team, their points, won-lost-halved over the matches that are decided', () => {
  assert.deepEqual(tab(CUP()).banner, {
    caption: 'Таны үзүүлэлт · WELLCOM', points: '0', line: 'оноо · W-L-H 0-1-0',
    spoken: 'Таны үзүүлэлт · WELLCOM: 0 оноо, 0 ялалт, 1 ялагдал, 0 тэнцээ',
  });
  assert.deepEqual(tab(CUP(), GAN).banner, {
    caption: 'Таны үзүүлэлт · ALTAI', points: '1', line: 'оноо · W-L-H 1-0-0',
    spoken: 'Таны үзүүлэлт · ALTAI: 1 оноо, 1 ялалт, 0 ялагдал, 0 тэнцээ',
  });
  // A halved match is half a point.
  const halved = CUP(); (halved.mp!.matches as Record<string, Record<string, unknown>>).m1.holes = SHARED();
  assert.deepEqual([tab(halved).banner?.points, tab(halved).banner?.line], ['0.5', 'оноо · W-L-H 0-0-1']);
  // A draw of singles has no team to name; nothing decided yet is a record too.
  assert.deepEqual(tab(DRAW(), GAN).banner, {
    caption: 'Таны үзүүлэлт', points: '0', line: 'оноо · W-L-H 0-0-0', spoken: 'Таны үзүүлэлт: 0 оноо, 0 ялалт, 0 ялагдал, 0 тэнцээ',
  });
  // Not on the roster, an official, nobody signed in: no line. Nor while no match is drawn.
  for (const viewer of [NOBODY, ADMIN, null, undefined] as PageViewer[]) assert.equal(seenBy(CUP(), viewer).banner, null, String(viewer?.id));
  assert.equal(tab(CUP({ mp: { matches: {} } })).banner, null);
  // An older roster entry is kept under a key of its own, and carries the member's id.
  const older = CUP();
  (older.mp!.roster as Record<string, unknown>).p_b2 = { name: 'Б. Ундрам', userId: 'u_und', teamId: 'b' };
  assert.equal(tab(older, { id: 'u_und' }).banner?.caption, 'Таны үзүүлэлт · WELLCOM');
});

test('the shelves: on the course, stopped for a while, to come, decided — each with its count and its session', () => {
  const m = tab(CUP());
  assert.deepEqual(m.shelves.map(s => [s.state, s.mark, s.count, s.side, s.rest]), [
    ['LIVE', 'Шууд', '2 матч', '1 дэх өдөр — FOUR-BALL · 13:00', null],
    ['SUSPENDED', 'Түр зогссон', '1 матч', '1 дэх өдөр — FOUR-BALL · 13:00', null],
    ['UPCOMING', 'Удахгүй', '4 матч', '2 дахь өдөр — SINGLES · 08:00', 'Бусад 2 матч · Хуваарь'],
    // A session with every match decided stands behind its score, and its line is the fold's own.
    ['COMPLETED', 'Дууссан', '2 матч', null, null],
  ]);
  // One session to a shelf: the head names it, and the group has no line of its own.
  assert.deepEqual(m.shelves.map(s => s.chunks.map(c => [c.key, c.label, c.fold])), [
    [['LIVE:0:s2', null, null]],
    [['SUSPENDED:0:s2', null, null]],
    [['UPCOMING:0:s3', null, null]],
    [['COMPLETED:0:s1', '1 дэх өдөр — FOURSOMES', 'ALTAI 1.5 – 0.5 WELLCOM']],
  ]);
});

test('a match as a row: the two sides, its number, how far it has got and how it stands', () => {
  const m = tab(CUP());
  // The member's own match leads its group; the rest keep the draw's order — by the clock, not by number.
  assert.deepEqual(rowsOf(m, 'LIVE'), [
    '★ Б. Ганболд / Д. Энхжин | №3 · THRU 2 | WELLCOM 1 UP | Б. Тэмүүлэн (ТА) / Д. Батсайхан',
    'С. Мөнх-Эрдэнэ / Ж. Маргад | №4 · THRU 3 | ALTAI 2 UP | Б. Ундрам / Б. Самдан',
  ]);
  assert.deepEqual(rowsOf(m, 'SUSPENDED'), ['Ч. Бат-Амгалан / О. Бат-Эрдэнэ | №5 · THRU 1 | AS | О. Солонгобат / Н. Энхтуяа']);
  // Decided: who took it and by how much, the winners marked; a halved match has neither.
  assert.deepEqual(rowsOf(m, 'COMPLETED'), [
    '★ Б. Ганболд / С. Мөнх-Эрдэнэ + | №1 | ALTAI 10 & 8 | Б. Тэмүүлэн (ТА) / Б. Ундрам −',
    'Д. Энхжин / Ж. Маргад | №2 | ТЭНЦСЭН | Д. Батсайхан / Б. Самдан',
  ]);
  const [mine] = shelfOf(m, 'LIVE').chunks[0].matches;
  // The team is named apart from the standing, so that a screen can put one under the other where a name is long.
  assert.deepEqual([mine.key, mine.state, mine.mine, mine.team, mine.main, mine.pointer, mine.note], ['m3', 'LIVE', true, 'WELLCOM', '1 UP', null, null]);
  const [won, shared] = shelfOf(m, 'COMPLETED').chunks[0].matches;
  assert.deepEqual([won.team, won.main, shared.team, shared.main], ['ALTAI', '10 & 8', null, 'ТЭНЦСЭН']);
  // All square, or still to tee off: no team to name.
  assert.deepEqual(shelfOf(m, 'SUSPENDED').chunks[0].matches.map(r => [r.team, r.main]), [[null, 'AS']]);
  assert.deepEqual(shelfOf(m, 'UPCOMING').chunks[0].matches.map(r => [r.team, r.main]), [[null, '08:30'], [null, '08:00']]);
  assert.deepEqual(mine.route, { pathname: '/play/match/[id]', params: { id: 'tn_cup', mid: 'm3' } });
  assert.deepEqual(mine.b.names, [{ key: 'u_tem', text: 'Б. Тэмүүлэн', you: true }, { key: 'p_b3', text: 'Д. Батсайхан', you: false }]);
  assert.equal(mine.spoken, '3-р матч, Таных, Шууд, Б. Ганболд, Д. Энхжин – Б. Тэмүүлэн, Д. Батсайхан, WELLCOM 1 UP, THRU 2');
  const [, halved] = shelfOf(m, 'COMPLETED').chunks[0].matches;
  assert.equal(halved.spoken, '2-р матч, Дууссан, Д. Энхжин, Ж. Маргад – Д. Батсайхан, Б. Самдан, Тэнцсэн');
  // Nobody's own for a reader who plays in none; the other team's member has the same rows, marked their way.
  assert.deepEqual(rowsOf(tab(CUP(), NOBODY), 'LIVE'), [
    'С. Мөнх-Эрдэнэ / Ж. Маргад | №4 · THRU 3 | ALTAI 2 UP | Б. Ундрам / Б. Самдан',
    'Б. Ганболд / Д. Энхжин | №3 · THRU 2 | WELLCOM 1 UP | Б. Тэмүүлэн / Д. Батсайхан',
  ]);
  assert.equal(rowsOf(tab(CUP(), GAN), 'LIVE')[0], '★ Б. Ганболд (ТА) / Д. Энхжин | №3 · THRU 2 | WELLCOM 1 UP | Б. Тэмүүлэн / Д. Батсайхан');
});

test(`of the matches still to tee off the first ${SOON_SHOWN} of a session are shown, the member’s own first; the rest are the draw’s`, () => {
  assert.equal(SOON_SHOWN, 2);
  const m = tab(CUP());
  assert.deepEqual(rowsOf(m, 'UPCOMING'), [
    '★ Б. Ганболд | №9 · Tee time | 08:30 | Б. Тэмүүлэн (ТА)',
    'С. Мөнх-Эрдэнэ | №6 · Tee time | 08:00 | Б. Ундрам',
  ]);
  assert.equal(shelfOf(m, 'UPCOMING').chunks[0].matches[0].spoken, '9-р матч, Таных, Удахгүй, Б. Ганболд – Б. Тэмүүлэн, Tee time 08:30');
  // A reader who plays in none sees the first two off.
  assert.deepEqual(rowsOf(tab(CUP(), NOBODY), 'UPCOMING'), [
    'С. Мөнх-Эрдэнэ | №6 · Tee time | 08:00 | Б. Ундрам',
    'Д. Энхжин | №7 · Tee time | 08:10 | Д. Батсайхан',
  ]);
  // Three to come: one more, said as one. Two: all are shown, and no row leads on.
  const three = CUP(); delete (three.mp!.matches as Record<string, unknown>).m8;
  assert.deepEqual([shelfOf(tab(three), 'UPCOMING').count, shelfOf(tab(three), 'UPCOMING').rest], ['3 матч', 'Бусад 1 матч · Хуваарь']);
  const two = CUP(); delete (two.mp!.matches as Record<string, unknown>).m8; delete (two.mp!.matches as Record<string, unknown>).m7;
  assert.deepEqual([shelfOf(tab(two), 'UPCOMING').count, shelfOf(tab(two), 'UPCOMING').rest, rowsOf(tab(two), 'UPCOMING').length], ['2 матч', null, 2]);
  // Before anything is out, two sessions are to come: two of each, and the row counts what both leave out.
  const morning = CUP();
  for (const k of ['m3', 'm4', 'm5']) (morning.mp!.matches as Record<string, Record<string, unknown>>)[k] = { ...MATCHES()[k], holes: {}, stateOverride: null };
  const soon = shelfOf(tab(morning, NOBODY, D1 + 12 * HOUR), 'UPCOMING');
  assert.deepEqual([soon.count, soon.side, soon.rest], ['7 матч', null, 'Бусад 3 матч · Хуваарь']);
  assert.deepEqual(soon.chunks.map(c => [c.label, c.matches.map(r => r.key)]), [
    ['1 дэх өдөр — FOUR-BALL · 13:00', ['m4', 'm3']],
    ['2 дахь өдөр — SINGLES · 08:00', ['m6', 'm7']],
  ]);
  // A match with no time yet says so with a dash, and comes after those that have one.
  const untimed = CUP(); (untimed.mp!.matches as Record<string, Record<string, unknown>>).m6.teeTime = '';
  assert.deepEqual(rowsOf(tab(untimed, NOBODY), 'UPCOMING'), [
    'Д. Энхжин | №7 · Tee time | 08:10 | Д. Батсайхан',
    'Ж. Маргад | №8 · Tee time | 08:20 | Б. Самдан',
  ]);
  const none = CUP({ mp: { matches: { m6: { ...MATCHES().m6, teeTime: '' } } } });
  assert.deepEqual(rowsOf(tab(none, NOBODY), 'UPCOMING'), ['С. Мөнх-Эрдэнэ | №6 | – | Б. Ундрам']);
});

test('a session with every match decided is folded behind its score — but not when it is all the tab has', () => {
  // Alone on the tab it is what there is to show: open, and the shelf's head names it.
  const only = CUP({ mp: { matches: { m1: MATCHES().m1, m2: MATCHES().m2 } } });
  const shelf = shelfOf(tab(only), 'COMPLETED');
  assert.deepEqual([shelf.side, shelf.chunks[0].label, shelf.chunks[0].fold, shelf.chunks[0].matches.length], ['1 дэх өдөр — FOURSOMES · 08:00', null, null, 2]);
  // Two sessions decided and nothing else: each behind its score, in the draw's order.
  const both = CUP({ mp: { matches: { m1: MATCHES().m1, m2: MATCHES().m2, m3: { ...MATCHES().m3, holes: TAKEN('b') } } } });
  assert.deepEqual(shelfOf(tab(both), 'COMPLETED').chunks.map(c => [c.label, c.fold, c.matches.length]), [
    ['1 дэх өдөр — FOURSOMES', 'ALTAI 1.5 – 0.5 WELLCOM', 2],
    ['1 дэх өдөр — FOUR-BALL', 'ALTAI 0 – 1 WELLCOM', 1],
  ]);
  // A session with a match still out is not decided: its finished matches stand open, under its line.
  const part = CUP(); (part.mp!.matches as Record<string, Record<string, unknown>>).m4.holes = TAKEN('a');
  assert.deepEqual(shelfOf(tab(part), 'COMPLETED').chunks.map(c => [c.label, c.fold, c.matches.map(r => r.key)]), [
    ['1 дэх өдөр — FOURSOMES', 'ALTAI 1.5 – 0.5 WELLCOM', ['m1', 'm2']],
    ['1 дэх өдөр — FOUR-BALL · 13:00', null, ['m4']],
  ]);
});

test('the playoff: no number, sudden death said, never folded away, and no line in the session scores', () => {
  // Level after its three holes, a fourth halved, the fifth taken by WELLCOM.
  const over = tab(PLAYOFF({ 1: 'h', 2: 'h', 3: 'h', 4: 'h', 5: 'b' }), TEM, D1 + 40 * HOUR);
  const done = shelfOf(over, 'COMPLETED');
  assert.deepEqual(done.chunks.map(c => [c.label, c.fold, c.matches.length]), [
    ['1 дэх өдөр — FOURSOMES', 'ALTAI 1 – 1 WELLCOM', 2],
    ['1 дэх өдөр — FOUR-BALL', 'ALTAI 1.5 – 1.5 WELLCOM', 3],
    ['2 дахь өдөр — SINGLES', 'ALTAI 2 – 2 WELLCOM', 4],
    ['Playoff — FOURSOMES · 15:00', null, 1],
  ]);
  assert.equal(done.count, '10 матч');
  const row = done.chunks[3].matches[0];
  assert.equal(rowLine(row), '★ Б. Ганболд / С. Мөнх-Эрдэнэ − | Playoff | WELLCOM 1 UP (Sudden death) | Б. Тэмүүлэн (ТА) / Б. Ундрам +');
  assert.equal(row.spoken, 'Playoff, Таных, Дууссан, Б. Ганболд, С. Мөнх-Эрдэнэ – Б. Тэмүүлэн, Б. Ундрам, WELLCOM 1 UP, Sudden death');
  // The cup is level, 4.5 – 4.5: the playoff pays no point, and has no line of figures — only how it stands.
  assert.deepEqual(over.sessions?.rows.map(r => [r.label, r.a, r.b, r.ahead, r.played]), [
    ['1 дэх өдөр — FOURSOMES', '1', '1', null, true],
    ['1 дэх өдөр — FOUR-BALL', '1.5', '1.5', null, true],
    ['2 дахь өдөр — SINGLES', '2', '2', null, true],
  ]);
  assert.equal(over.sessions?.playoff, 'WELLCOM 1 UP');
  // On the course, on its third hole; then level after the three, and on to the first again.
  const third = shelfOf(tab(PLAYOFF({ 1: 'a', 2: 'h' }), TEM, D1 + 39 * HOUR + 30 * MIN), 'LIVE');
  assert.deepEqual([third.side, rowLine(third.chunks[0].matches[0])], [
    'Playoff — FOURSOMES · 15:00',
    '★ Б. Ганболд / С. Мөнх-Эрдэнэ | THRU 2 | ALTAI 1 UP | Б. Тэмүүлэн (ТА) / Б. Ундрам',
  ]);
  const level = tab(PLAYOFF({ 1: 'a', 2: 'b', 3: 'h' }), TEM, D1 + 40 * HOUR);
  assert.equal(rowsOf(level, 'LIVE')[0], '★ Б. Ганболд / С. Мөнх-Эрдэнэ | THRU 3 | AS | Б. Тэмүүлэн (ТА) / Б. Ундрам');
  assert.equal(level.sessions?.playoff, 'AS');
  assert.equal(rowsOf(tab(PLAYOFF({ 1: 'a', 2: 'b', 3: 'h', 4: 'h' }), TEM, D1 + 40 * HOUR), 'LIVE')[0],
    '★ Б. Ганболд / С. Мөнх-Эрдэнэ | THRU 4 | AS (Sudden death) | Б. Тэмүүлэн (ТА) / Б. Ундрам');
  // Drawn and still to tee off.
  assert.equal(rowsOf(tab(PLAYOFF({}), TEM, D1 + 38 * HOUR), 'UPCOMING')[0], '★ Б. Ганболд / С. Мөнх-Эрдэнэ | Tee time | 15:00 | Б. Тэмүүлэн (ТА) / Б. Ундрам');
  // Not drawn yet: nothing to say of it.
  assert.equal(tab(PLAYOFF(null), TEM, D1 + 38 * HOUR).sessions?.playoff, null);
});

test('a cup’s score session by session: the side with more of a session’s points, and a session nobody has a point in', () => {
  assert.deepEqual(tab(CUP()).sessions, {
    columns: { a: 'ALTAI', b: 'WELLCOM' },
    rows: [
      { key: '0', label: '1 дэх өдөр — FOURSOMES', a: '1.5', b: '0.5', ahead: 'a', played: true },
      // The four-balls are out, and none is decided: a match on the course pays nothing yet.
      { key: '1', label: '1 дэх өдөр — FOUR-BALL', a: '0', b: '0', ahead: null, played: false },
      { key: '2', label: '2 дахь өдөр — SINGLES', a: '0', b: '0', ahead: null, played: false },
    ],
    playoff: null,
  });
  // A session shared has points and nobody ahead.
  const shared = CUP(); (shared.mp!.matches as Record<string, Record<string, unknown>>).m1.holes = SHARED();
  assert.deepEqual(tab(shared).sessions?.rows[0], { key: '0', label: '1 дэх өдөр — FOURSOMES', a: '1', b: '1', ahead: null, played: true });
  // A match that names no session has a line of its own, so that the lines add up to the score.
  const loose = CUP(); (loose.mp!.matches as Record<string, Record<string, unknown>>).m2.sessionId = '';
  assert.deepEqual(tab(loose).sessions?.rows.map(r => [r.label, r.a, r.b]), [
    ['1 дэх өдөр — FOURSOMES', '1', '0'], ['1 дэх өдөр — FOUR-BALL', '0', '0'], ['2 дахь өдөр — SINGLES', '0', '0'], ['Session-гүй', '0.5', '0.5'],
  ]);
  // No sessions, no matches, or no teams: no table.
  assert.equal(tab(CUP({ mp: { sessions: {} } })).sessions, null);
  assert.equal(tab(CUP({ mp: { matches: {} } })).sessions, null);
  assert.equal(tab(DRAW()).sessions, null);
});

test('every player’s record in a cup, team by team, and each pair’s together', () => {
  const stats = tab(CUP()).stats!;
  assert.deepEqual(stats.teams.map(team => [team.key, team.title, team.color, team.rows.map(r => `${r.name}${r.you ? ' (ТА)' : ''} | ${r.played} | ${r.wlh} | ${r.points}`)]), [
    // The most points first, then the most wins, then by name.
    ['a', 'ALTAI', '#3D5A99', ['Б. Ганболд | 1 | 1-0-0 | 1', 'С. Мөнх-Эрдэнэ | 1 | 1-0-0 | 1', 'Д. Энхжин | 1 | 0-0-1 | 0.5', 'Ж. Маргад | 1 | 0-0-1 | 0.5']],
    ['b', 'WELLCOM', '#B45A1B', ['Б. Самдан | 1 | 0-0-1 | 0.5', 'Д. Батсайхан | 1 | 0-0-1 | 0.5', 'Б. Тэмүүлэн (ТА) | 1 | 0-1-0 | 0', 'Б. Ундрам | 1 | 0-1-0 | 0']],
  ]);
  assert.equal(stats.teams[0].rows[0].spoken, 'Б. Ганболд, 1 матч, 1 ялалт, 0 ялагдал, 0 тэнцээ, 1 оноо');
  assert.equal(stats.teams[1].rows[2].spoken, 'Б. Тэмүүлэн, Та, 1 матч, 0 ялалт, 1 ялагдал, 0 тэнцээ, 0 оноо');
  // The pairs with the best balance of wins first.
  assert.deepEqual(stats.pairs.map(p => [p.team, p.color, p.names, p.played, p.wlh]), [
    ['a', '#3D5A99', 'С. Мөнх-Эрдэнэ / Б. Ганболд', '1', '1-0-0'],
    ['a', '#3D5A99', 'Д. Энхжин / Ж. Маргад', '1', '0-0-1'],
    ['b', '#B45A1B', 'Д. Батсайхан / Б. Самдан', '1', '0-0-1'],
    ['b', '#B45A1B', 'Б. Ундрам / Б. Тэмүүлэн', '1', '0-1-0'],
  ]);
  assert.equal(stats.pairs[0].spoken, 'С. Мөнх-Эрдэнэ / Б. Ганболд, ALTAI, 1 матч, 1 ялалт, 0 ялагдал, 0 тэнцээ');
  assert.equal(new Set(stats.pairs.map(p => p.key)).size, 4);
  // Until a match is decided there is nothing to record; a team with nobody in a decided match has no table.
  assert.equal(tab(CUP({ mp: { matches: { m3: MATCHES().m3 } } })).stats, null);
  const oneSided = CUP({ mp: { matches: { m1: { ...MATCHES().m1, players: { a: ['u_gan', 'p_a2'], b: [] } } } } });
  assert.deepEqual(tab(oneSided).stats?.teams.map(team => team.key), ['a']);
  // A draw of singles has standings in their place.
  assert.equal(tab(DRAW()).stats, null);
  assert.deepEqual(tab(CUP()).standings, []);
});

test('the member’s way to their next match’s holes: it waits for the tee time, and then for the next match', () => {
  // Their four-ball went off at 13:10.
  assert.deepEqual(tab(CUP()).door, { path: '/score/tn_cup/m3', opens: null });
  assert.deepEqual(tab(CUP(), TEM, D1 + 13 * HOUR).door, { path: '/score/tn_cup/m3', opens: '13:10-д нээгдэнэ' });
  assert.deepEqual(tab(CUP(), TEM, D1 + 13 * HOUR + 10 * MIN - 1).door, { path: '/score/tn_cup/m3', opens: '13:10-д нээгдэнэ' });
  assert.deepEqual(tab(CUP(), TEM, D1 + 13 * HOUR + 10 * MIN).door, { path: '/score/tn_cup/m3', opens: null });
  assert.deepEqual(tab(CUP(), GAN).door, { path: '/score/tn_cup/m3', opens: null });
  // That one decided, the next is tomorrow's single.
  const next = CUP(); (next.mp!.matches as Record<string, Record<string, unknown>>).m3.holes = TAKEN('b');
  assert.deepEqual(tab(next).door, { path: '/score/tn_cup/m9', opens: '08:30-д нээгдэнэ' });
  assert.deepEqual(tab(next, TEM, D1 + 32 * HOUR + 30 * MIN).door, { path: '/score/tn_cup/m9', opens: null });
  // A match with no time of its own waits for its session's start.
  const untimed = CUP(); (untimed.mp!.matches as Record<string, Record<string, unknown>>).m3.teeTime = '';
  assert.deepEqual(tab(untimed, TEM, D1 + 12 * HOUR).door, { path: '/score/tn_cup/m3', opens: '13:00-д нээгдэнэ' });
  // Nothing left to play; not in any match; an official, who has the way on each match's own page; nobody signed in.
  const done = CUP({ mp: { matches: { m1: MATCHES().m1 } } });
  assert.equal(tab(done).door, null);
  for (const viewer of [NOBODY, ADMIN, MARSHAL, null, undefined] as PageViewer[]) assert.equal(seenBy(CUP(), viewer).door, null, String(viewer?.id));
  // A match kept under a key that cannot stand in an address has no way on from here.
  const odd = CUP({ mp: { matches: { 'match 3': MATCHES().m3 } } });
  assert.equal(tab(odd).door, null);
});

test('a draw of singles: the row points at the side that is up, the strokes a side receives, and the standings', () => {
  const m = tab(DRAW(), GAN);
  assert.deepEqual(m.shelves.map(s => [s.state, s.count, s.side, s.rest, s.chunks.map(c => [c.label, c.fold])]), [
    ['LIVE', '1 матч', null, null, [[null, null]]],
    ['UPCOMING', '1 матч', null, null, [[null, null]]],
    ['COMPLETED', '1 матч', null, null, [[null, null]]],
  ]);
  // The higher handicap receives the difference: 15 against 8 is seven strokes.
  assert.deepEqual(rowsOf(m, 'LIVE'), ['★ Б. Ганболд (ТА) | №1 · THRU 3 | ◀ 2 UP | Б. Тэмүүлэн [+7 цох.]']);
  assert.deepEqual(shelfOf(m, 'LIVE').chunks[0].matches.map(r => [r.team, r.main, r.pointer]), [[null, '2 UP', 'a']]);
  assert.equal(shelfOf(m, 'LIVE').chunks[0].matches[0].spoken, '1-р матч, Таных, Шууд, Б. Ганболд – Б. Тэмүүлэн, Б. Ганболд 2 UP, THRU 3, Б. Тэмүүлэн +7 цох.');
  // To come, with no time yet: nothing to point at.
  assert.deepEqual(rowsOf(m, 'UPCOMING'), ['★ Б. Ганболд (ТА) | №3 | – | Д. Энхжин [+2 цох.]']);
  // Decided: the pointer is at who took it. A player with no handicap plays level.
  assert.deepEqual(rowsOf(m, 'COMPLETED'), ['Д. Энхжин − | №2 | 10 & 8 ▶ | Ж. Маргад +']);
  assert.equal(shelfOf(m, 'COMPLETED').chunks[0].matches[0].spoken, '2-р матч, Дууссан, Д. Энхжин – Ж. Маргад, Ж. Маргад 10 & 8');
  // All square has nobody to point at.
  const square = DRAW(); (square.mp!.matches as Record<string, Record<string, unknown>>).d1.holes = { 1: 'a', 2: 'b' };
  assert.equal(rowsOf(tab(square, GAN), 'LIVE')[0], '★ Б. Ганболд (ТА) | №1 · THRU 2 | AS | Б. Тэмүүлэн [+7 цох.]');
  // The standings: everybody with a decided match, the most points first.
  assert.deepEqual(m.standings, [
    { key: 'p_4', name: 'Ж. Маргад', you: false, played: '1', wlh: '1-0-0', points: '1', spoken: 'Ж. Маргад, 1 матч, 1 ялалт, 0 ялагдал, 0 тэнцээ, 1 оноо' },
    { key: 'p_3', name: 'Д. Энхжин', you: false, played: '1', wlh: '0-1-0', points: '0', spoken: 'Д. Энхжин, 1 матч, 0 ялалт, 1 ялагдал, 0 тэнцээ, 0 оноо' },
  ]);
  assert.deepEqual(m.door, { path: '/score/tn_draw/d1', opens: null });
  // A cup's singles are played off handicap too, where the roster has one for each.
  const cup = CUP();
  Object.assign((cup.mp!.roster as Record<string, Record<string, unknown>>).u_gan, { hcp: 20 });
  Object.assign((cup.mp!.roster as Record<string, Record<string, unknown>>).u_tem, { hcp: 12.4 });
  assert.equal(rowsOf(tab(cup), 'UPCOMING')[0], '★ Б. Ганболд [+8 цох.] | №9 · Tee time | 08:30 | Б. Тэмүүлэн (ТА)');
});

test('a tournament with nothing drawn: no shelves, no line of the member’s, nothing under them', () => {
  assert.deepEqual(tab(CUP({ mp: { matches: {} } })), { kind: 'cup', banner: null, door: null, shelves: [], sessions: null, stats: null, standings: [] });
  assert.deepEqual(tab({ id: 'tn_cup', format: 'ryder' }), { kind: 'cup', banner: null, door: null, shelves: [], sessions: null, stats: null, standings: [] });
  assert.deepEqual(tab({ id: 'tn_draw', format: 'match' }), { kind: 'singles', banner: null, door: null, shelves: [], sessions: null, stats: null, standings: [] });
});

test('a record a hand has been at: a side with nobody, a match with no number, a session that is gone, an id that leads nowhere', () => {
  const tn = CUP({
    mp: {
      matches: {
        // Nobody drawn on one side, and a player the roster has no name for on the other.
        m1: { sessionId: 's2', number: 1, teeTime: '13:00', players: { a: [], b: ['p_gone', 'p_b2'] }, holes: { 1: 'a' } },
        // No number, no time, no players at all.
        m2: { sessionId: 's2', holes: { 1: 'b' } },
        // Its session was taken away; and one that never named any.
        m3: { sessionId: 's_gone', number: 3, players: { a: ['u_gan'], b: ['u_tem'] }, holes: { 1: 'h' } },
        m4: { number: 4, players: { a: ['p_a2'], b: ['p_b2'] }, holes: { 1: 'h' } },
      },
    },
  });
  const live = shelfOf(tab(tn), 'LIVE');
  assert.equal(live.side, null);
  assert.deepEqual(live.chunks.map(c => [c.label, c.matches.map(rowLine)]), [
    ['Session-гүй', ['★ Б. Ганболд | №3 · THRU 1 | AS | Б. Тэмүүлэн (ТА)']],
    ['Session-гүй', ['С. Мөнх-Эрдэнэ | №4 · THRU 1 | AS | Б. Ундрам']],
    ['1 дэх өдөр — FOUR-BALL · 13:00', ['— | №1 · THRU 1 | ALTAI 1 UP | Б. Ундрам', '— | THRU 1 | WELLCOM 1 UP | —']],
  ]);
  assert.equal(live.chunks[2].matches[1].spoken, 'Матч, Шууд, — – —, WELLCOM 1 UP, THRU 1');
  assert.equal(new Set(live.chunks.map(c => c.key)).size, 3);
  // A match is known by the key it is kept under, whatever it says of itself.
  const renamed = CUP({ mp: { matches: { mX: { ...MATCHES().m3, id: 'other' } } } });
  assert.equal(shelfOf(tab(renamed), 'LIVE').chunks[0].matches[0].route?.params.mid, 'mX');
  assert.deepEqual(tab(renamed).door, { path: '/score/tn_cup/mX', opens: null });
  // A tournament whose id could lead elsewhere: its rows open nothing, and there is no way on to the site.
  const lost = tab({ ...CUP(), id: 'a/b' });
  assert.deepEqual([shelfOf(lost, 'LIVE').chunks[0].matches.map(r => r.route), lost.door], [[null, null], null]);
});

test('a record that holds what it should not: every page says what it says of the record with that place taken out', () => {
  // A place in a record, to put the wrong thing into or to take out.
  const at = (tn: Tournament, ...path: string[]) => path.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], tn.mp) as Record<string, unknown>;
  // One wrong place at a time, and the same place taken out by hand (@ubgolf/core/match-record).
  const wrong: [string, (tn: Tournament) => void, (tn: Tournament) => void][] = [
    ['a side that is a word', (tn) => { at(tn, 'matches', 'm3', 'players').a = 'u_gan'; }, (tn) => { delete at(tn, 'matches', 'm3', 'players').a; }],
    ['holes that are a word', (tn) => { at(tn, 'matches', 'm4').holes = 'aah'; }, (tn) => { delete at(tn, 'matches', 'm4').holes; }],
    ['a number of holes that is none', (tn) => { at(tn, 'matches', 'm1').totalHoles = 1e9; }, (tn) => { delete at(tn, 'matches', 'm1').totalHoles; }],
    ['a tee time that is a number', (tn) => { at(tn, 'matches', 'm3').teeTime = 13.1; }, (tn) => { delete at(tn, 'matches', 'm3').teeTime; }],
    ['a match’s number that is a record', (tn) => { at(tn, 'matches', 'm3').number = { n: 3 }; }, (tn) => { delete at(tn, 'matches', 'm3').number; }],
    ['a match that is a word', (tn) => { at(tn, 'matches').m5 = 'm5'; }, (tn) => { delete at(tn, 'matches').m5; }],
    ['a player’s name that is a record', (tn) => { at(tn, 'roster', 'u_gan').name = { first: 'Б', last: 'Ганболд' }; }, (tn) => { delete at(tn, 'roster', 'u_gan').name; }],
    ['a session’s format that is a record', (tn) => { at(tn, 'sessions', 's2').format = { en: 'FOURBALL' }; }, (tn) => { delete at(tn, 'sessions', 's2').format; }],
    ['a team’s short name that is a number', (tn) => { at(tn, 'teams', 'a').short = 7; }, (tn) => { delete at(tn, 'teams', 'a').short; }],
  ];
  for (const [what, putIn, takeOut] of wrong) {
    const bad = CUP();
    const mended = CUP();
    putIn(bad);
    takeOut(mended);
    for (const viewer of [TEM, GAN, ADMIN, null]) {
      const ctx = { viewer, now: NOW, t };
      assert.deepEqual(matchTab(bad, ctx), matchTab(mended, ctx), what);
      assert.deepEqual(matchSchedule(bad, ctx), matchSchedule(mended, ctx), what);
      for (const matchId of Object.keys(MATCHES())) assert.deepEqual(matchPage(bad, { ...ctx, matchId }), matchPage(mended, { ...ctx, matchId }), `${what}: ${matchId}`);
    }
  }
});

// ---- The cups that are over ----

test('the cups that are over: the latest first, each with its score and who took it', () => {
  const past = (id: string, name: string, startDate: string, matches: Record<string, unknown>, teams?: Record<string, unknown>): Tournament => ({
    id, name, format: 'ryder', startDate,
    mp: { teams: teams ?? { a: { name: 'Altai Eagles', short: 'ALTAI' }, b: { name: 'Wellcom Diesels', short: 'WELLCOM' } }, sessions: SESSIONS(), matches } as Mp,
  });
  const won = (side: 'a' | 'b', n: number) => ({ sessionId: 's1', number: n, holes: TAKEN(side) });
  const all: Tournament[] = [
    past('tn_cup24', 'Намрын цом', '2024-09-07', {
      m1: won('a', 1), m2: won('b', 2),
      // Level on points, and settled by a playoff — which pays none.
      mp1: { sessionId: 'sp', number: 1, playoff: true, totalHoles: 3, holeList: [1, 8, 9], holes: { 1: 'h', 2: 'b', 3: 'h' } },
    }),
    CUP(),
    past('tn_cup25', 'M Cup 2025', '2025-05-10', { m1: won('a', 1), m2: won('a', 2), m3: won('b', 3) }),
    // Not over: a match still to finish. Not a cup: stroke play, a draw of singles.
    past('tn_cup23', 'M Cup 2023', '2023-05-10', { m1: won('a', 1), m2: { sessionId: 's1', number: 2, holes: { 1: 'a' } } }),
    { id: 'tn_open', name: 'UB Open', format: 'stroke', startDate: '2025-08-21' },
    { ...DRAW(), id: 'tn_draw25', startDate: '2025-06-01' },
    past('tn_cup22', 'M Cup', '2022-05-10', { m1: won('b', 1) }, { a: { name: 'Altai' }, b: { name: 'Wellcom' } }),
  ];
  assert.deepEqual(cupHistory(all, 'tn_cup', { t }), [
    {
      key: '0:tn_cup25', opens: true, id: 'tn_cup25', title: 'M Cup 2025',
      a: { short: 'ALTAI', points: '2', won: true }, b: { short: 'WELLCOM', points: '1', won: false },
      spoken: 'M Cup 2025, ALTAI 2 – 1 WELLCOM, Ялагч ALTAI',
    },
    {
      // A name that does not say its year has it after it.
      key: '1:tn_cup24', opens: true, id: 'tn_cup24', title: 'Намрын цом · 2024',
      a: { short: 'ALTAI', points: '1', won: false }, b: { short: 'WELLCOM', points: '1', won: true },
      spoken: 'Намрын цом · 2024, ALTAI 1 – 1 WELLCOM, Ялагч WELLCOM',
    },
    {
      // Teams with no short name go by the whole one.
      key: '2:tn_cup22', opens: true, id: 'tn_cup22', title: 'M Cup · 2022',
      a: { short: 'Altai', points: '0', won: false }, b: { short: 'Wellcom', points: '1', won: true },
      spoken: 'M Cup · 2022, Altai 0 – 1 Wellcom, Ялагч Wellcom',
    },
  ]);
  // The cup on the page is left out whichever it is; with none over there is nothing.
  assert.deepEqual(cupHistory(all, 'tn_cup25', { t }).map(c => c.id), ['tn_cup24', 'tn_cup22']);
  assert.deepEqual(cupHistory([CUP()], 'tn_other', { t }), []);
  assert.deepEqual(cupHistory([], 'tn_cup', { t }), []);
  // A cup with no name or date, and one whose id could lead elsewhere: listed, the second opening nothing.
  const odd = cupHistory([{ ...past('a/b', '', '', { m1: won('a', 1) }) }, past('tn_ok', '  ', '', { m1: won('a', 1) })], 'tn_cup', { t });
  assert.deepEqual(odd.map(c => [c.opens, c.id, c.title]), [[false, 'a/b', '—'], [true, 'tn_ok', '—']]);
});

// ---- The draw ----

test('the «Хуваарь» tab: the sessions in the draw’s order, each with its day and its matches by the clock; the decided ones last', () => {
  const s = matchSchedule(CUP(), { viewer: TEM, now: NOW, t });
  assert.deepEqual(s.blocks.map(b => [b.key, b.title, b.when, b.finished, b.count, b.fold]), [
    ['0:s2', '1 дэх өдөр — FOUR-BALL', '5-р сарын 15 · 13:00', false, '3 матч', null],
    ['1:s3', '2 дахь өдөр — SINGLES', '5-р сарын 16 · 08:00', false, '4 матч', null],
    ['2:s1', '1 дэх өдөр — FOURSOMES', '5-р сарын 15 · 08:00', true, '2 матч', 'ALTAI 1.5 – 0.5 WELLCOM'],
  ]);
  // The draw's own order: the member's match is marked where it stands, and every match to come is there.
  assert.deepEqual(s.blocks[0].matches.map(rowLine), [
    'С. Мөнх-Эрдэнэ / Ж. Маргад | №4 · THRU 3 | ALTAI 2 UP | Б. Ундрам / Б. Самдан',
    '★ Б. Ганболд / Д. Энхжин | №3 · THRU 2 | WELLCOM 1 UP | Б. Тэмүүлэн (ТА) / Д. Батсайхан',
    'Ч. Бат-Амгалан / О. Бат-Эрдэнэ | №5 · THRU 1 | AS | О. Солонгобат / Н. Энхтуяа',
  ]);
  assert.deepEqual(s.blocks[1].matches.map(r => r.key), ['m6', 'm7', 'm8', 'm9']);
  assert.deepEqual(s.blocks[2].matches.map(r => r.key), ['m1', 'm2']);
  assert.deepEqual(s.door, { path: '/score/tn_cup/m3', opens: null });
  // A session that is all the draw has is not folded away.
  const only = matchSchedule(CUP({ mp: { matches: { m1: MATCHES().m1, m2: MATCHES().m2 } } }), { viewer: NOBODY, now: NOW, t });
  assert.deepEqual(only.blocks.map(b => [b.title, b.finished, b.fold, b.matches.length]), [['1 дэх өдөр — FOURSOMES', true, null, 2]]);
  assert.equal(only.door, null);
  // The playoff says which holes it goes round, and stands open when it is decided.
  const playoff = matchSchedule(PLAYOFF({ 1: 'h', 2: 'b', 3: 'h' }), { viewer: NOBODY, now: D1 + 40 * HOUR, t });
  assert.deepEqual(playoff.blocks.map(b => [b.title, b.when, b.finished, b.fold === null]), [
    ['1 дэх өдөр — FOURSOMES', '5-р сарын 15 · 08:00', true, false],
    ['1 дэх өдөр — FOUR-BALL', '5-р сарын 15 · 13:00', true, false],
    ['2 дахь өдөр — SINGLES', '5-р сарын 16 · 08:00', true, false],
    ['Playoff — FOURSOMES', '5-р сарын 16 · 15:00 · 1, 8, 9-р нүх', true, true],
  ]);
});

test('the draw of a tournament with no sessions is one block; matches that name no session have a block of their own', () => {
  const draw = matchSchedule(DRAW(), { viewer: GAN, now: NOW, t });
  assert.deepEqual(draw.blocks.map(b => [b.key, b.title, b.when, b.finished, b.count, b.fold]), [['0:none', null, null, false, '3 матч', null]]);
  // By the clock; the match with no time yet is last.
  assert.deepEqual(draw.blocks[0].matches.map(rowLine), [
    '★ Б. Ганболд (ТА) | №1 · THRU 3 | ◀ 2 UP | Б. Тэмүүлэн [+7 цох.]',
    'Д. Энхжин − | №2 | 10 & 8 ▶ | Ж. Маргад +',
    '★ Б. Ганболд (ТА) | №3 | – | Д. Энхжин [+2 цох.]',
  ]);
  const loose = CUP(); (loose.mp!.matches as Record<string, Record<string, unknown>>).m2.sessionId = '';
  assert.deepEqual(matchSchedule(loose, { viewer: NOBODY, now: NOW, t }).blocks.map(b => [b.title, b.when, b.count, b.fold]), [
    ['1 дэх өдөр — FOUR-BALL', '5-р сарын 15 · 13:00', '3 матч', null],
    ['2 дахь өдөр — SINGLES', '5-р сарын 16 · 08:00', '4 матч', null],
    ['1 дэх өдөр — FOURSOMES', '5-р сарын 15 · 08:00', '1 матч', 'ALTAI 1 – 0 WELLCOM'],
    // Decided, with no session: it has no score of its own to stand behind. The matches that name none come last.
    ['Session-гүй', null, '1 матч', null],
  ]);
  // Nothing drawn; and not match play at all.
  assert.deepEqual(matchSchedule(CUP({ mp: { matches: {} } }), { viewer: TEM, now: NOW, t }), { blocks: [], door: null });
  assert.deepEqual(matchSchedule({ id: 'tn_open', format: 'stroke' }, { viewer: TEM, now: NOW, t }), { blocks: [], door: null });
  // A tournament with no first day has no day to give a session.
  const undated = matchSchedule(CUP({ startDate: '' }), { viewer: NOBODY, now: NOW, t });
  assert.deepEqual(undated.blocks.map(b => b.when), ['13:00', '08:00', '08:00']);
});

// ---- One match's page ----

test('a match on the course: the two sides, the team that is up, how far it has got, and its holes', () => {
  const p = page(CUP(), 'm3');
  const { a, b, holes, ...rest } = p;
  assert.deepEqual(rest, {
    tournamentId: 'tn_cup', title: '3-р матч', name: 'M Cup 2026', state: 'LIVE', mark: 'Шууд', mine: true,
    line: '1 дэх өдөр — FOUR-BALL · 5-р сарын 15 · 13:10',
    teams: { a: 'ALTAI', b: 'WELLCOM' },
    over: 'WELLCOM', main: '1 UP', under: 'THRU 2', pointer: null,
    enter: { path: '/score/tn_cup/m3', opens: null },
    legend: 'A = ALTAI · W = WELLCOM · – = ТЭНЦСЭН',
    holesSpoken: '1 WELLCOM, 2 Тэнцсэн',
    spoken: 'Б. Ганболд, Д. Энхжин – Б. Тэмүүлэн, Д. Батсайхан, WELLCOM 1 UP, THRU 2',
  });
  assert.deepEqual([sideLine(a), sideLine(b)], ['Б. Ганболд / Д. Энхжин', 'Б. Тэмүүлэн (ТА) / Д. Батсайхан']);
  // Two rows of nine: the first hole WELLCOM's, the second halved, the third being played.
  assert.deepEqual(holes.map(row => row.map(c => `${c.no}${c.mark}${c.current ? '*' : ''}`).join(' ')), [
    '1W 2– 3* 4 5 6 7 8 9',
    '10 11 12 13 14 15 16 17 18',
  ]);
  assert.deepEqual(holes[0].slice(0, 3), [
    { key: '1', no: '1', mark: 'W', won: 'b', current: false },
    { key: '2', no: '2', mark: '–', won: 'h', current: false },
    { key: '3', no: '3', mark: '', won: null, current: true },
  ]);
  // Stopped for a while, the hole it stopped on is still the one it is on.
  const stopped = page(CUP(), 'm5', NOBODY);
  assert.deepEqual([stopped.state, stopped.mark, stopped.mine, stopped.over, stopped.main, stopped.under, stopped.enter], ['SUSPENDED', 'Түр зогссон', false, null, 'AS', 'THRU 1', null]);
  assert.equal(stopped.holes[0].map(c => `${c.no}${c.mark}${c.current ? '*' : ''}`).join(' '), '1– 2* 3 4 5 6 7 8 9');
});

test('a match still to tee off: its tee time, no holes, and the way on waiting for the time', () => {
  const p = page(CUP(), 'm9');
  assert.deepEqual([p.title, p.state, p.mark, p.line], ['9-р матч', 'UPCOMING', 'Удахгүй', '2 дахь өдөр — SINGLES · 5-р сарын 16 · 08:30']);
  assert.deepEqual([p.over, p.main, p.under, p.holes, p.legend, p.holesSpoken], ['Tee time', '08:30', null, [], null, '']);
  assert.equal(p.spoken, 'Б. Ганболд – Б. Тэмүүлэн, Tee time 08:30');
  // The players wait for the tee time; so does the scorer a match was given.
  assert.deepEqual(p.enter, { path: '/score/tn_cup/m9', opens: '08:30-д нээгдэнэ' });
  assert.deepEqual(page(CUP(), 'm9', TEM, D1 + 32 * HOUR + 30 * MIN).enter, { path: '/score/tn_cup/m9', opens: null });
  const given = CUP(); (given.mp!.matches as Record<string, Record<string, unknown>>).m9.scorerIds = { u_none: true };
  assert.deepEqual(page(given, 'm9', NOBODY).enter, { path: '/score/tn_cup/m9', opens: '08:30-д нээгдэнэ' });
  // An admin and a marshal never wait, and have the way on every match that is not decided.
  for (const official of [ADMIN, MARSHAL]) {
    assert.deepEqual(page(CUP(), 'm9', official).enter, { path: '/score/tn_cup/m9', opens: null });
    assert.deepEqual(page(CUP(), 'm4', official).enter, { path: '/score/tn_cup/m4', opens: null });
    assert.equal(page(CUP(), 'm1', official).enter, null);
  }
  // Anybody else has none: not their match, or nobody signed in.
  assert.equal(page(CUP(), 'm9', NOBODY).enter, null);
  assert.equal(page(CUP(), 'm4', TEM).enter, null);
  assert.equal(page(CUP(), 'm9', null).enter, null);
  // No time at all: a dash, and nothing over it.
  const untimed = CUP(); (untimed.mp!.matches as Record<string, Record<string, unknown>>).m9.teeTime = '';
  assert.deepEqual([page(untimed, 'm9').over, page(untimed, 'm9').main, page(untimed, 'm9').line], [null, '–', '2 дахь өдөр — SINGLES · 5-р сарын 16']);
});

test('a decided match: who took it and by how much, the holes it was decided in, and no way on', () => {
  const won = page(CUP(), 'm1');
  assert.deepEqual([won.state, won.mark, won.over, won.main, won.under, won.enter], ['COMPLETED', 'Дууссан', 'ALTAI', '10 & 8', null, null]);
  assert.deepEqual([sideLine(won.a), sideLine(won.b)], ['Б. Ганболд / С. Мөнх-Эрдэнэ +', 'Б. Тэмүүлэн (ТА) / Б. Ундрам −']);
  // Ten holes were enough; the eight after them were not played, and none is being played.
  assert.deepEqual(won.holes.map(row => row.map(c => `${c.no}${c.mark}${c.current ? '*' : ''}`).join(' ')), [
    '1A 2A 3A 4A 5A 6A 7A 8A 9A',
    '10A 11 12 13 14 15 16 17 18',
  ]);
  assert.equal(won.spoken, 'Б. Ганболд, С. Мөнх-Эрдэнэ – Б. Тэмүүлэн, Б. Ундрам, ALTAI 10 & 8');
  const halved = page(CUP(), 'm2');
  assert.deepEqual([halved.over, halved.main, halved.under, halved.mine], [null, 'ТЭНЦСЭН', null, false]);
  assert.equal(halved.holesSpoken.split(', ').length, 18);
  assert.equal(halved.spoken, 'Д. Энхжин, Ж. Маргад – Д. Батсайхан, Б. Самдан, Тэнцсэн');
});

test('the playoff’s page: its own few holes, and the same again one at a time', () => {
  const tn = PLAYOFF({ 1: 'h', 2: 'h', 3: 'h', 4: 'h', 5: 'b' });
  const p = page(tn, 'mp1', TEM, D1 + 40 * HOUR);
  assert.deepEqual([p.title, p.state, p.line], ['Playoff', 'COMPLETED', 'Playoff — FOURSOMES · 5-р сарын 16 · 15:00 · 1, 8, 9-р нүх']);
  assert.deepEqual([p.over, p.main, p.under, p.enter], ['WELLCOM', '1 UP', 'Sudden death', null]);
  // The 1st, the 8th and the 9th; then the 1st and the 8th again, past the match's own holes.
  assert.deepEqual(p.holes.map(row => row.map(c => `${c.no}${c.mark}`).join(' ')), ['1– 8– 9– +1– +8W']);
  assert.deepEqual(p.holes[0].map(c => c.key), ['1', '2', '3', '4', '5']);
  assert.equal(p.holesSpoken, '1 Тэнцсэн, 8 Тэнцсэн, 9 Тэнцсэн, +1 Тэнцсэн, +8 WELLCOM');
  assert.equal(p.spoken, 'Б. Ганболд, С. Мөнх-Эрдэнэ – Б. Тэмүүлэн, Б. Ундрам, WELLCOM 1 UP, Sudden death');
  // Level after the three: the next hole is there to be played, and is the one it is on.
  const level = page(PLAYOFF({ 1: 'a', 2: 'b', 3: 'h' }), 'mp1', TEM, D1 + 40 * HOUR);
  assert.deepEqual([level.state, level.over, level.main, level.under], ['LIVE', null, 'AS', 'THRU 3']);
  assert.deepEqual(level.holes.map(row => row.map(c => `${c.no}${c.mark}${c.current ? '*' : ''}`).join(' ')), ['1A 8W 9– +1*']);
  assert.equal(page(PLAYOFF({ 1: 'a', 2: 'b', 3: 'h', 4: 'h' }), 'mp1', TEM, D1 + 40 * HOUR).under, 'THRU 4 · Sudden death');
  // Drawn and still to tee off: the player has the way on, and waits.
  const soon = page(PLAYOFF({}), 'mp1', TEM, D1 + 38 * HOUR);
  assert.deepEqual([soon.over, soon.main, soon.holes, soon.enter], ['Tee time', '15:00', [], { path: '/score/tn_cup/mp1', opens: '15:00-д нээгдэнэ' }]);
});

test('a match of a draw of singles: the side that is up is pointed at, and the holes are A’s and B’s', () => {
  const p = page(DRAW(), 'd1', GAN);
  assert.deepEqual([p.title, p.name, p.line, p.teams], ['1-р матч', 'Match Play Championship', '08:00', null]);
  assert.deepEqual([p.over, p.main, p.under, p.pointer], [null, '2 UP', 'THRU 3', 'a']);
  assert.deepEqual([sideLine(p.a), sideLine(p.b)], ['Б. Ганболд (ТА)', 'Б. Тэмүүлэн [+7 цох.]']);
  assert.equal(p.legend, 'A = Б. Ганболд · B = Б. Тэмүүлэн · – = ТЭНЦСЭН');
  assert.equal(p.holes[0].map(c => `${c.no}${c.mark}${c.current ? '*' : ''}`).join(' '), '1A 2A 3– 4* 5 6 7 8 9');
  assert.equal(p.holesSpoken, '1 Б. Ганболд, 2 Б. Ганболд, 3 Тэнцсэн');
  assert.equal(p.spoken, 'Б. Ганболд – Б. Тэмүүлэн, Б. Ганболд 2 UP, THRU 3, Б. Тэмүүлэн +7 цох.');
  const done = page(DRAW(), 'd2', GAN);
  assert.deepEqual([done.over, done.main, done.pointer, done.mine, done.enter], [null, '10 & 8', 'b', false, null]);
  // All square: nobody to point at.
  const square = DRAW(); (square.mp!.matches as Record<string, Record<string, unknown>>).d1.holes = { 1: 'a', 2: 'b' };
  assert.deepEqual([page(square, 'd1', GAN).main, page(square, 'd1', GAN).pointer], ['AS', null]);
  // Two teams whose names begin with the same letter are A and B as well.
  const same = CUP({ mp: { teams: { a: { name: 'Altai', short: 'ALTAI' }, b: { name: 'Arig', short: 'ARIG' } } } });
  assert.equal(page(same, 'm3').legend, 'A = ALTAI · B = ARIG · – = ТЭНЦСЭН');
  assert.equal(page(same, 'm3').holes[0][0].mark, 'B');
  // A legend only once a hole has a mark to explain.
  assert.equal(page(CUP(), 'm9').legend, null);
});

test('no page for a match the tournament does not have, or for one that could not be opened', () => {
  const ask = (tn: Tournament, matchId: string) => matchPage(tn, { viewer: TEM, matchId, now: NOW, t });
  assert.equal(ask(CUP(), 'm99'), null);
  // A word every object answers to is not a match.
  for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty', '']) assert.equal(ask(CUP(), key), null, key);
  // Not match play; no record of matches; an id that could lead elsewhere.
  assert.equal(ask({ id: 'tn_open', format: 'stroke' }, 'm1'), null);
  assert.equal(ask({ id: 'tn_cup', format: 'ryder' }, 'm1'), null);
  assert.equal(ask({ ...CUP(), id: 'a/b' }, 'm3'), null);
  // What is kept under a match's key is no match.
  assert.equal(ask(CUP({ mp: { matches: { m1: 'x', m2: null } } }), 'm1'), null);
  assert.equal(ask(CUP({ mp: { matches: { m1: 'x', m2: null } } }), 'm2'), null);
  // A match with next to nothing in it still has a page.
  const bare = page(CUP({ mp: { matches: { m1: {} } } }), 'm1', NOBODY);
  assert.deepEqual([bare.title, bare.state, bare.line, bare.over, bare.main, sideLine(bare.a), sideLine(bare.b), bare.holes, bare.enter], ['Матч', 'UPCOMING', '', null, '–', '—', '—', [], null]);
  assert.equal(page({ ...CUP(), name: '  ' }, 'm3').name, '—');
});

// ---- English ----

test('the Match Center, the draw and a match’s page in English', () => {
  setLang('en');
  try {
    const m = matchTab(CUP(), { viewer: TEM, now: NOW, t, lang: 'en' })!;
    assert.deepEqual(m.banner, {
      caption: 'Your record · WELLCOM', points: '0', line: 'pts · W-L-H 0-1-0', spoken: 'Your record · WELLCOM: 0 pts, 0 won, 1 lost, 0 halved',
    });
    assert.deepEqual(m.shelves.map(s => [s.mark, s.count, s.side, s.rest]), [
      ['Live', '2 matches', 'Day 1 — FOUR-BALL · 13:00', null],
      ['Suspended', '1 match', 'Day 1 — FOUR-BALL · 13:00', null],
      ['Upcoming', '4 matches', 'Day 2 — SINGLES · 08:00', '2 more matches · Schedule'],
      ['Finished', '2 matches', null, null],
    ]);
    assert.equal(rowsOf(m, 'UPCOMING')[0], '★ Б. Ганболд | #9 · Tee time | 08:30 | Б. Тэмүүлэн (ТА)');
    assert.equal(rowsOf(m, 'COMPLETED')[1], 'Д. Энхжин / Ж. Маргад | #2 | HALVED | Д. Батсайхан / Б. Самдан');
    assert.equal(shelfOf(m, 'LIVE').chunks[0].matches[0].spoken, 'Match 3, Yours, Live, Б. Ганболд, Д. Энхжин – Б. Тэмүүлэн, Д. Батсайхан, WELLCOM 1 UP, THRU 2');
    assert.deepEqual(m.sessions?.rows.map(r => r.label), ['Day 1 — FOURSOMES', 'Day 1 — FOUR-BALL', 'Day 2 — SINGLES']);
    assert.equal(m.stats?.teams[1].rows[2].spoken, 'Б. Тэмүүлэн, You, 1 match, 0 won, 1 lost, 0 halved, 0 pts');
    assert.equal(matchTab(DRAW(), { viewer: GAN, now: NOW, t, lang: 'en' })!.shelves[0].chunks[0].matches[0].b.strokes, '+7 str.');
    const s = matchSchedule(PLAYOFF({}), { viewer: NOBODY, now: D1 + 38 * HOUR, t, lang: 'en' });
    assert.deepEqual(s.blocks.map(b => [b.title, b.when, b.count]), [
      ['Playoff — FOURSOMES', 'May 16 · 15:00 · Holes 1, 8, 9', '1 match'],
      ['Day 1 — FOURSOMES', 'May 15 · 08:00', '2 matches'],
      ['Day 1 — FOUR-BALL', 'May 15 · 13:00', '3 matches'],
      ['Day 2 — SINGLES', 'May 16 · 08:00', '4 matches'],
    ]);
    const p = matchPage(CUP(), { viewer: TEM, matchId: 'm9', now: NOW, t, lang: 'en' })!;
    assert.deepEqual([p.title, p.mark, p.line, p.over, p.enter?.opens], ['Match 9', 'Upcoming', 'Day 2 — SINGLES · May 16 · 08:30', 'Tee time', 'Opens at 08:30']);
    assert.equal(matchPage(CUP(), { viewer: TEM, matchId: 'm3', now: NOW, t, lang: 'en' })!.legend, 'A = ALTAI · W = WELLCOM · – = HALVED');
    assert.equal(cupHistory([{ ...CUP({ mp: { matches: { m1: MATCHES().m1 } } }), id: 'tn_old', name: 'Cup' }], 'tn_cup', { t, lang: 'en' })[0].spoken, 'Cup · 2026, ALTAI 1 – 0 WELLCOM, Winner ALTAI');
  } finally {
    setLang('mn');
  }
});
