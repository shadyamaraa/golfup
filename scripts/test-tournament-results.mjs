// packages/core/src/tournament-results.js — a tournament's results, apart from
// any screen: what kind of results it has; for one ranked on a board, every
// board's lines in the order a table of results stands in, who leads it or won
// it, and the field's numbers; for a cup, the two teams' points, who took it,
// and every session with its matches; for a draw of singles, the standings.
// V1 has its own model for all of it (src/tournament-results.js:
// tnResultModel), which its sheet draws. This file runs that model as it is
// today beside the shared rule, for every record here in each of the three
// states a tournament can be in, and holds the rule to it wherever the two
// mean the same. Then it says where the shared file parts from V1 on purpose,
// and works a number of results out by hand. Nothing here reads a database.

// V1's model pulls in the Match Center's team helpers, and those i18n.js,
// which reads localStorage when it is loaded: a stand-in, as
// scripts/test-results.mjs has.
globalThis.localStorage = {
  _v: { golfup_lang: 'en' },
  getItem(k) { return this._v[k] ?? null; },
  setItem(k, v) { this._v[k] = String(v); },
  removeItem(k) { delete this._v[k]; }
};
const { tnResultModel } = await import('../src/tournament-results.js');

import test from 'node:test';
import assert from 'node:assert/strict';
import { resultsKind, lineMembers, tnResults } from '../packages/core/src/tournament-results.js';
import { mcCards } from '../packages/core/src/tournament-match.js';
import { tnResult } from '../packages/core/src/tournament-list.js';
import { UNGROUPED } from '../packages/core/src/matchplay.js';
import {
  GAN, TEM, NOBODY, PARS, HOUR, day, card, FIELD, ALL_IN, OPEN, SCRAMBLE, FOURBALL, SHEET, wonBy, allHalved,
  SESSIONS, CUP, CUP_LIVE, CUP_OVER, CUP_LEVEL, CUP_PLAYING_OFF, CUP_PLAYED_OFF, CUP_EMPTY, CUP_BARE, CUP_OLD, DRAW, ZOO,
  momentsOf, stamp,
} from './tournament-zoo.mjs';

const STATES = ['live', 'final', 'upcoming'];
// The cup here is played on 5 and 6 September 2026: the first afternoon, and the second.
const FIRST = day('2026-09-05') + 14 * HOUR;
const LAST = day('2026-09-06') + 15 * HOUR;
const NOW = FIRST;

// ---- More records, for what a table of results has to place ----

// A board with a line in each of its four parts: the cut fell after the
// first round on the best two, Энхжин withdrew, and one entry has no card.
const FOUR_PARTS = () => OPEN({
  cutAfterRound: 1, cutSize: 2,
  players: { u_enkh: { ...FIELD().u_enkh, status: 'WD' }, p_late: { name: 'Late Entry' } }
});

// The design's page: divisions, every card in, one who withdrew.
const DIVIDED = () => OPEN({
  spDivisions: 'gender', scores: ALL_IN(), players: { u_tem: { ...FIELD().u_tem, status: 'WD' } }
});

// A cup whose draw is kept in no order: the sessions the last first, a match
// numbered past the others, one that names no session, one that names a
// session which is gone, and a session nobody is drawn in (the second
// afternoon's).
const STRAY = () => {
  const s = SESSIONS();
  const s4 = { id: 's4', day: 2, number: 2, format: 'SINGLES', startTime: '13:00' };
  return CUP(
    [['s3', wonBy('b')], ['s1', wonBy('a'), { number: 9 }], [null, allHalved()], ['gone', wonBy('a')], ['s1', {}], ['s2', allHalved()]],
    { sessions: { s4, s3: s.s3, s2: s.s2, s1: s.s1 } }
  );
};

// A draw of singles with three matches in: two of the four are level in front.
const ROUND_ROBIN = () => {
  const tn = DRAW();
  tn.mp.matches = {
    m1: { id: 'm1', number: 1, format: 'SINGLES', players: { a: ['u_gan'], b: ['u_tem'] }, holes: wonBy('a') },
    m2: { id: 'm2', number: 2, format: 'SINGLES', players: { a: ['u_enkh'], b: ['p_guest'] }, holes: wonBy('b') },
    m3: { id: 'm3', number: 3, format: 'SINGLES', players: { a: ['u_gan'], b: ['p_guest'] }, holes: allHalved() }
  };
  return tn;
};

const MORE = [
  ['a board with a line in each of its four parts', FOUR_PARTS()],
  ['divisions, every card in, one who withdrew', DIVIDED()],
  ['Stableford in divisions with a cut', OPEN({ spScoring: 'stableford', spDivisions: 'gender', cutAfterRound: 1, cutSize: 1 })],
  ['a cup whose draw is kept in no order', STRAY()],
  ['a cup that is over, closed', { ...CUP_OVER(), status: 'final' }],
  ['a draw of singles, three matches in', ROUND_ROBIN()],
  ['a draw of singles, nothing finished', { ...DRAW(), mp: { ...DRAW().mp, matches: { m1: DRAW().mp.matches.m1 } } }],
  ['a cup with nothing drawn that holds a typed-in board', { ...CUP_EMPTY(), par: 72, rounds: 2, entries: SHEET().entries }],
  ['the same record as stroke play', { ...CUP_EMPTY(), format: 'stroke', par: 72, rounds: 2, entries: SHEET().entries }],
];
const EVERY = [...ZOO, ...MORE];

const drawn = (tn) => Object.values(tn?.mp?.matches || {}).filter(Boolean).length > 0;
const brief = (e) => [e.name, e.posLabel, e.total];
const names = (list) => list.map(e => e.name);

// ---- Held to V1's model ----

test('a board’s results are V1’s: the boards, each one’s lines and its four parts, who leads, the rounds, the field’s numbers — for every record in every state', () => {
  let boards = 0;
  let lines = 0;
  for (const [name, tn] of EVERY) {
    for (const state of STATES) {
      const said = `${name}, ${state}`;
      const v1 = tnResultModel(tn, { state });
      const ours = tnResults(tn, state, { viewer: GAN, now: NOW });
      assert.equal(ours.state, state, said);
      if (v1.kind !== 'stroke') {
        // V1 goes by the format alone; with a match drawn the two agree on what it is.
        assert.equal(ours.kind, !drawn(tn) ? 'board' : v1.kind === 'ryder' ? 'cup' : 'singles', said);
        continue;
      }
      assert.equal(ours.kind, 'board', said);
      assert.equal(ours.points, v1.points, said);
      assert.equal(ours.team, v1.team, said);
      assert.equal(ours.rounds, v1.rounds, said);
      assert.equal(ours.round, v1.round, said);
      assert.equal(ours.lines, v1.players, said);
      assert.equal(ours.boards.length, v1.boards.length, said);
      ours.boards.forEach((board, i) => {
        const was = v1.boards[i];
        assert.equal(board.division, was.division, said);
        for (const part of ['entries', 'leaders', 'inPlay', 'cut', 'retired', 'idle']) {
          assert.deepEqual(board[part], was[part], `${said}: ${part} of the board ${i + 1}`);
        }
        // Every line stands in one part, and in one only.
        assert.equal(board.inPlay.length + board.cut.length + board.retired.length + board.idle.length, board.entries.length, said);
        lines += board.entries.length;
      });
      boards += ours.boards.length;
      // The field's numbers are V1's, under one other name: what V1 calls `players` counts teams too.
      const { players, ...rest } = v1.stats || {};
      assert.deepEqual(ours.stats, v1.stats ? { ...rest, lines: players } : null, said);
      // Nobody is named before the first day, whatever the record holds; after it, once a line has a place.
      assert.equal(ours.empty, state === 'upcoming' || v1.boards.every(b => !b.inPlay.length), said);
    }
  }
  assert.ok(boards > 90 && lines > 250, `${boards} boards, ${lines} lines`);
});

test('a cup’s results are V1’s: the teams and their points, the sessions in the draw’s order, each one’s score and its matches by number, every match’s line — for every cup in every state at every moment', () => {
  let rows = 0;
  let cups = 0;
  const seen = new Set();
  for (const [name, tn] of EVERY) {
    for (const state of STATES) {
      const v1 = tnResultModel(tn, { state });
      if (v1.kind !== 'ryder' || !drawn(tn)) continue;
      for (const now of [...momentsOf(tn), FIRST, LAST]) {
        const said = `${name}, ${state}, at ${stamp(now)}`;
        const ours = tnResults(tn, state, { viewer: GAN, now });
        assert.equal(ours.kind, 'cup', said);
        for (const k of ['a', 'b']) {
          const { key, ...team } = v1.teams[k];
          assert.equal(key, k);
          assert.deepEqual(ours.teams[k], team, said);
        }
        assert.equal(ours.matches, v1.matches, said);
        assert.equal(ours.played, v1.played, said);
        assert.equal(ours.empty, state === 'upcoming', said);

        // Who took it. V1's rows say whether every ordinary match is decided and whether a playoff is drawn, its
        // sessions whether one waits for its draw; its `winner` is the side in front, or the playoff's.
        const v1Rows = v1.sessions.flatMap(s => s.matches);
        const ordinary = v1Rows.filter(r => !r.playoff);
        const decided = ordinary.length > 0 && ordinary.every(r => r.state === 'COMPLETED');
        const waits = v1.sessions.some(s => s.id !== UNGROUPED && !s.playoff && !s.matches.length);
        const lastDay = tn.endDate || tn.startDate ? day(tn.endDate || tn.startDate) : null;
        const allIn = decided && (v1Rows.some(r => r.playoff) || (!waits && (lastDay === null || now >= lastDay)));
        const front = v1.teams.a.points > v1.teams.b.points ? 'a' : v1.teams.b.points > v1.teams.a.points ? 'b' : null;
        const over = allIn || state === 'final';
        assert.equal(ours.over, over, said);
        assert.equal(ours.winner, over ? v1.winner : null, said);
        assert.equal(ours.ahead, over ? null : front, said);
        assert.equal(ours.byPlayoff, over && !!v1.winner && !front, said);
        assert.equal(ours.level, over && !v1.winner, said);
        assert.equal(ours.owed, allIn && !v1.winner && state !== 'final', said);
        seen.add([ours.over, !!ours.winner, ours.byPlayoff, !!ours.ahead, ours.level, ours.owed].join());

        // The sessions: V1's, but for those nobody is drawn in.
        const v1Blocks = v1.sessions.filter(s => s.matches.length);
        assert.deepEqual(ours.sessions.map(s => s.id), v1Blocks.map(s => (s.id === UNGROUPED ? null : s.id)), said);
        ours.sessions.forEach((block, i) => {
          const was = v1Blocks[i];
          assert.deepEqual(block.totals, was.playoff ? null : was.totals, `${said}: the score of ${was.id}`);
          if (block.id === null) assert.equal(block.session, null, said);
          else {
            assert.deepEqual(
              [block.session.day ?? null, block.session.number ?? null, !!block.session.playoff, block.session.format || '', block.session.startTime || ''],
              [was.day, was.number, was.playoff, was.format, was.startTime], said);
          }
          assert.equal(block.matches.length, was.matches.length, said);
          block.matches.forEach((c, j) => {
            const row = was.matches[j];
            const at = `${said}: ${c.id}`;
            assert.equal(c.id, row.id, at);
            assert.equal(c.number, row.number, at);
            assert.equal(c.playoff, row.playoff, at);
            assert.deepEqual(c.sides.a.map(p => p.name), row.a, at);
            assert.deepEqual(c.sides.b.map(p => p.name), row.b, at);
            assert.equal(c.state, row.state, at);
            assert.equal(c.state === 'UPCOMING' ? '' : c.status, row.result, at);
            assert.equal(c.thru, row.thru, at);
            assert.equal(c.state === 'COMPLETED' ? c.winner : null, row.winner, at);
            assert.equal(c.state === 'COMPLETED' ? null : c.leader, row.leader, at);
            rows++;
          });
        });
        // Every match stands in one session, as the card the Match Center has of it for this reader at this moment.
        const byId = (x, y) => (x.id < y.id ? -1 : 1);
        assert.deepEqual(ours.sessions.flatMap(s => s.matches).sort(byId), mcCards(tn, GAN, now).sort(byId), said);
        cups++;
      }
    }
  }
  assert.ok(cups >= 400 && rows > 1500, `${cups} cups, ${rows} matches`);
  // Every way a cup can stand was met: played with one side ahead and with none, won on points, won in the playoff,
  // ended level, and level with a playoff owed.
  assert.deepEqual([...seen].sort(), [
    'false,false,false,false,false,false', 'false,false,false,true,false,false',
    'true,false,false,false,true,false', 'true,false,false,false,true,true',
    'true,true,false,false,false,false', 'true,true,true,false,false,false',
  ]);
});

test('a draw of singles’ results are V1’s: the standings, each one’s place, who heads them, how much is played — for every draw in every state', () => {
  let rows = 0;
  const line = ({ pid, name, played, w, l, h, points, rank, posLabel }) => ({ pid, name, played, w, l, h, points, rank, posLabel });
  for (const [name, tn] of EVERY) {
    for (const state of STATES) {
      const said = `${name}, ${state}`;
      const v1 = tnResultModel(tn, { state });
      if (v1.kind !== 'singles' || !drawn(tn)) continue;
      const ours = tnResults(tn, state);
      assert.equal(ours.kind, 'singles', said);
      assert.deepEqual(ours.standings.map(line), v1.standings.map(line), said);
      assert.deepEqual(ours.leaders.map(line), v1.leaders.map(line), said);
      assert.equal(ours.matches, v1.matches, said);
      assert.equal(ours.played, v1.played, said);
      assert.equal(ours.empty, state === 'upcoming' || !v1.standings.length, said);
      rows += ours.standings.length;
    }
  }
  assert.ok(rows >= 18, `${rows} lines`);
});

// ---- A tournament ranked on a board, worked out by hand ----

test('the design’s page: a board for each division, each ranked on its own, one who withdrew under those with a place', () => {
  const r = tnResults(DIVIDED(), 'final');
  assert.deepEqual([r.kind, r.state, r.empty, r.points, r.team, r.rounds, r.round, r.lines], ['board', 'final', false, false, false, 2, 2, 4]);
  assert.deepEqual(r.boards.map(b => b.division), ['male', 'female']);
  const [men, women] = r.boards;
  // 70 + 69 against a par of 72 is −5; the guest's 69 + 73 is −2. Тэмүүлэн's 141 holds no place.
  assert.deepEqual(men.inPlay.map(e => [...brief(e), e.gross, e.rounds]), [['Ганболд Бат', '1', -5, 139, [-2, -3]], ['John Smith', '2', -2, 142, [-3, 1]]]);
  assert.deepEqual(names(men.leaders), ['Ганболд Бат']);
  assert.deepEqual(men.retired.map(e => [e.name, e.posLabel, e.rank]), [['Тэмүүлэн Дорж', 'WD', Infinity]]);
  assert.deepEqual([men.cut, men.idle], [[], []]);
  assert.deepEqual(women.inPlay.map(e => [...brief(e), e.gross]), [['Энхжин Сараа', '1', 6, 150]]);
  assert.deepEqual(names(women.leaders), ['Энхжин Сараа']);
});

test('a board’s lines stand in four parts, in the order of a table of results: with a place, missed the cut, out, nothing in', () => {
  const r = tnResults(FOUR_PARTS(), 'live');
  const [board] = r.boards;
  assert.equal(r.boards.length, 1);
  assert.equal(board.division, null);
  // After the first round: −3, −3, −2; the best two and ties stay, and the second round is under way.
  assert.deepEqual(board.inPlay.map(brief), [['John Smith', 'T1', -3], ['Тэмүүлэн Дорж', 'T1', -3]]);
  assert.deepEqual(board.cut.map(brief), [['Ганболд Бат', 'CUT', -1]]);
  assert.deepEqual(board.retired.map(brief), [['Энхжин Сараа', 'WD', 4]]);
  assert.deepEqual(board.idle.map(e => [e.name, e.posLabel]), [['Late Entry', '–']]);
  assert.deepEqual(names(board.leaders), ['John Smith', 'Тэмүүлэн Дорж']);
  // The ranking itself keeps one with nothing in above those who are out: a table of results puts them last.
  assert.deepEqual(names(board.entries), ['John Smith', 'Тэмүүлэн Дорж', 'Late Entry', 'Ганболд Бат', 'Энхжин Сараа']);
  assert.deepEqual([r.lines, r.round, r.rounds, r.empty], [5, 2, 2, false]);
});

test('everybody level in first place leads together, and the next place is counted past them', () => {
  const tn = OPEN({ rounds: 1, scores: { u_gan: { 1: card(-1) }, u_tem: { 1: card(-1) }, u_enkh: { 1: card(-1) }, p_guest: { 1: card(2) } } });
  const [board] = tnResults(tn, 'final').boards;
  assert.deepEqual(board.inPlay.map(brief), [['Ганболд Бат', 'T1', -1], ['Тэмүүлэн Дорж', 'T1', -1], ['Энхжин Сараа', 'T1', -1], ['John Smith', '4', 2]]);
  assert.deepEqual(names(board.leaders), ['Ганболд Бат', 'Тэмүүлэн Дорж', 'Энхжин Сараа']);
});

test('played for Stableford points, the most points lead', () => {
  const r = tnResults(OPEN({ spScoring: 'stableford', scores: ALL_IN() }), 'final');
  assert.equal(r.points, true);
  const [board] = r.boards;
  // Two points a par, one more for each stroke received and each stroke under par: 20 strokes a round outweigh +4 and +2.
  assert.deepEqual(board.inPlay.map(brief), [['Энхжин Сараа', '1', 106], ['Тэмүүлэн Дорж', '2', 99], ['Ганболд Бат', '3', 93], ['John Smith', '4', 74]]);
  assert.deepEqual(names(board.leaders), ['Энхжин Сараа']);
  assert.equal(tnResults(OPEN({ scores: ALL_IN() }), 'final').points, false);
});

test('a team event ranks teams, and a team’s line names its members; a player’s line names nobody', () => {
  const tn = SCRAMBLE();
  const r = tnResults(tn, 'live');
  assert.deepEqual([r.team, r.lines, r.rounds], [true, 2, 1]);
  const [board] = r.boards;
  assert.deepEqual(board.inPlay.map(brief), [['Ганболд / Тэмүүлэн', '1', -6], ['Энхжин / Smith', '2', -4]]);
  assert.deepEqual(lineMembers(tn, board.inPlay[0]), ['Ганболд Бат', 'Тэмүүлэн Дорж']);
  assert.deepEqual(lineMembers(tn, board.inPlay[1]), ['Энхжин Сараа', 'John Smith']);
  const open = OPEN();
  assert.equal(tnResults(open, 'live').team, false);
  for (const e of tnResults(open, 'live').boards[0].entries) assert.deepEqual(lineMembers(open, e), []);
  // A pair of a Four-Ball is a team as well.
  const fb = FOURBALL();
  assert.deepEqual(tnResults(fb, 'live').boards[0].entries.map(e => lineMembers(fb, e)), [['Ганболд Бат', 'Тэмүүлэн Дорж'], ['Энхжин Сараа', 'John Smith']]);
});

test('a record from the sheet days ranks the lines it was saved with, and has no numbers of the field', () => {
  const r = tnResults(SHEET(), 'final');
  const [board] = r.boards;
  assert.deepEqual(board.inPlay.map(brief), [['Бат Ганболд', '1', -4], ['Дорж Тэмүүлэн', '2', 1]]);
  assert.deepEqual(board.retired.map(e => [e.name, e.posLabel]), [['Smith John', 'WD']]);
  assert.deepEqual([r.rounds, r.round, r.lines, r.stats, r.empty, r.team, r.points], [2, 2, 3, null, false, false, false]);
  // Cards somebody left beside such a board are not its field's: with no roster, nothing is scored in the app.
  const left = SHEET({ course: 'sky', sp: { scores: { p_x: { 1: card(-1), 2: card(0) } } } });
  left.entries[0].pid = 'p_x';
  assert.equal(tnResults(left, 'final').stats, null);
});

test('with nobody placed there are no results yet: a field with no card in, a board with no line, no tournament at all', () => {
  const none = tnResults(OPEN({ scores: {} }), 'final');
  assert.deepEqual([none.empty, none.stats, none.boards.length, none.boards[0].inPlay.length, none.boards[0].idle.length, none.boards[0].leaders.length],
    [true, null, 1, 0, 4, 0]);
  // A list with no line is still one board, as the ranking has it: there is nobody on it.
  const bare = tnResults(SHEET({ entries: [] }), 'final');
  assert.deepEqual([bare.empty, bare.boards.map(b => [b.division, b.entries, b.leaders, b.inPlay, b.cut, b.retired, b.idle]), bare.lines, bare.stats],
    [true, [[null, [], [], [], [], [], []]], 0, null]);
  // Only people who are out: nobody has a place.
  const out = tnResults(OPEN({ players: Object.fromEntries(Object.entries(FIELD()).map(([pid, p]) => [pid, { ...p, status: 'DQ' }])) }), 'final');
  assert.deepEqual([out.empty, out.boards[0].retired.length], [true, 4]);
  for (const tn of [null, undefined, {}, { sp: {} }, { entries: 'none' }]) {
    for (const state of STATES) {
      const r = tnResults(tn, state);
      assert.deepEqual([r.kind, r.state, r.empty, r.boards.flatMap(b => b.entries), r.lines, r.stats, r.rounds, r.round, r.points, r.team],
        ['board', state, true, [], 0, null, 1, 1, false, false]);
    }
  }
});

// ---- The field's numbers, worked out by hand ----

const guest = { pid: 'p_guest', name: 'John Smith' };
const tem = { pid: 'u_tem', name: 'Тэмүүлэн Дорж' };
const gan = { pid: 'u_gan', name: 'Ганболд Бат' };

test('the field’s numbers: how many lines and how many finished, the eagles and birdies, each round’s low score and average, the lowest round of all', () => {
  // 70 69 76 69, then 69 72 74 73: two under par twice, three under three times, and nothing better than a birdie.
  assert.deepEqual(tnResults(OPEN({ scores: ALL_IN() }), 'final').stats, {
    hasPars: true, lines: 4, finished: 4, eagles: 0, birdies: 11,
    rounds: [
      { round: 1, count: 4, avg: 71, low: [{ ...tem, round: 1, gross: 69, toPar: -3 }, { ...guest, round: 1, gross: 69, toPar: -3 }] },
      { round: 2, count: 4, avg: 72, low: [{ ...gan, round: 2, gross: 69, toPar: -3 }] }
    ],
    // The first of them to have gone that low: a later 69 does not take it.
    best: { ...tem, round: 1, gross: 69, toPar: -3 }
  });
});

test('only a round with all eighteen holes in counts: its strokes, its birdies, the one who played it', () => {
  // The first round is in and the second is out on the course: nobody has finished, and the second has no line.
  const mid = tnResults(OPEN(), 'live').stats;
  assert.deepEqual([mid.lines, mid.finished, mid.birdies, mid.rounds.map(x => [x.round, x.count, x.avg])], [4, 0, 8, [[1, 4, 71]]]);
  // A 3 on the first, a par 5, is an eagle; the seventeen holes of the other card hold a birdie that is not counted yet.
  assert.equal(PARS[1], 5);
  const tn = OPEN({ rounds: 1, scores: { u_gan: { 1: { ...card(0), 1: 3 } }, u_tem: { 1: card(-1, 17) } } });
  assert.deepEqual(tnResults(tn, 'live').stats, {
    hasPars: true, lines: 4, finished: 1, eagles: 1, birdies: 0,
    rounds: [{ round: 1, count: 1, avg: 70, low: [{ ...gan, round: 1, gross: 70, toPar: -2 }] }],
    best: { ...gan, round: 1, gross: 70, toPar: -2 }
  });
  // Nobody has a whole round in: there is nothing to say of the field yet.
  assert.equal(tnResults(OPEN({ scores: { u_gan: { 1: card(-1, 17) } } }), 'live').stats, null);
  assert.equal(tnResults(OPEN({ scores: {} }), 'live').stats, null);
});

test('an average is not rounded here, and a withdrawal’s finished round counts as anybody’s', () => {
  const tn = OPEN({
    rounds: 1, scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(-3) }, u_enkh: { 1: card(4) } },
    players: { u_enkh: { ...FIELD().u_enkh, status: 'WD' } }
  });
  const { rounds, finished, lines } = tnResults(tn, 'final').stats;
  assert.deepEqual([rounds[0].count, rounds[0].avg, finished, lines], [3, 215 / 3, 3, 4]);
});

test('on a course with no card of its own there are no eagles or birdies to count, and a round is set against the tournament’s par', () => {
  const s = tnResults(OPEN({ course: '', venue: 'Somewhere Else', scores: ALL_IN() }), 'final').stats;
  assert.deepEqual([s.hasPars, s.eagles, s.birdies], [false, null, null]);
  assert.deepEqual(s.rounds[0].low, [{ ...tem, round: 1, gross: 69, toPar: -3 }, { ...guest, round: 1, gross: 69, toPar: -3 }]);
  assert.deepEqual(s.best, { ...tem, round: 1, gross: 69, toPar: -3 });
  // Where the course has a card, a round is set against that card's own pars, whatever par the record names.
  assert.equal(tnResults(OPEN({ par: 70, scores: ALL_IN() }), 'final').stats.best.toPar, -3);
  // A record that names no par is played to 72.
  const { par, ...noPar } = OPEN({ course: '', venue: 'Somewhere Else', scores: ALL_IN() });
  assert.equal(par, 72);
  assert.equal(tnResults({ ...noPar, par: 70 }, 'final').stats.best.toPar, -1);
  assert.equal(tnResults(noPar, 'final').stats.best.toPar, -3);
});

test('a team event’s numbers are its teams’; a Four-Ball, whose pairs have no card of their own, has none', () => {
  // One team is in with 66; the other is three holes from home.
  assert.deepEqual(tnResults(SCRAMBLE(), 'live').stats, {
    hasPars: true, lines: 2, finished: 1, eagles: 0, birdies: 6,
    rounds: [{ round: 1, count: 1, avg: 66, low: [{ pid: 'u_gan+u_tem', name: 'Ганболд / Тэмүүлэн', round: 1, gross: 66, toPar: -6 }] }],
    best: { pid: 'u_gan+u_tem', name: 'Ганболд / Тэмүүлэн', round: 1, gross: 66, toPar: -6 }
  });
  assert.equal(tnResults(FOURBALL(), 'live').stats, null);
});

// ---- A cup, worked out by hand ----

const flags = (r) => [r.over, r.winner, r.byPlayoff, r.ahead, r.level, r.owed];
const sessionsOf = (r) => r.sessions.map(s => [s.id, s.totals, s.matches.map(c => c.id)]);

test('a cup: the two teams and their points, and every session in the draw’s order with its score and its matches', () => {
  const r = tnResults(CUP_LIVE(), 'live', { viewer: null, now: NOW });
  assert.deepEqual([r.kind, r.state, r.empty, r.matches, r.played], ['cup', 'live', false, 6, 2]);
  assert.deepEqual([r.teams.a.name, r.teams.a.short, r.teams.a.color, r.teams.a.logo, r.teams.a.points], ['Altai Holding', 'ALTAI', '#112233', null, 1.5]);
  assert.deepEqual([r.teams.b.name, r.teams.b.short, r.teams.b.logo, r.teams.b.points], ['Wellcom', 'Wellcom', null, 0.5]);
  // The morning: one won and one halved. The afternoon's match on the course pays nothing yet.
  assert.deepEqual(sessionsOf(r), [
    ['s1', { a: 1.5, b: 0.5 }, ['m1', 'm2']], ['s2', { a: 0, b: 0 }, ['m3', 'm4']], ['s3', { a: 0, b: 0 }, ['m5', 'm6']]
  ]);
  assert.deepEqual(r.sessions.map(s => [s.session.day, s.session.number, s.session.format]), [[1, 1, 'FOURSOMES'], [1, 2, 'FOURBALL'], [2, 1, 'SINGLES']]);
  assert.deepEqual(r.sessions[0].matches.map(c => [c.state, c.status, c.winner]), [['COMPLETED', '10 & 8', 'a'], ['COMPLETED', 'HALVED', null]]);
  assert.deepEqual(r.sessions[1].matches.map(c => [c.state, c.status, c.leader, c.thru]), [['LIVE', '1 UP', 'a', 3], ['UPCOMING', 'AS', null, 0]]);
});

test('while a cup is played the side with more points is ahead, and nobody has won it — V1’s model names that side the winner from its first point', () => {
  for (const now of [FIRST, LAST]) assert.deepEqual(flags(tnResults(CUP_LIVE(), 'live', { now })), [false, null, false, 'a', false, false]);
  assert.equal(tnResultModel(CUP_LIVE(), { state: 'live' }).winner, 'a', 'V1 names a winner with four matches still to play');
  // Level while it is played: nobody is ahead, and it is not a cup that ended level.
  const level = CUP([['s1', wonBy('a')], ['s1', wonBy('b')], ['s2', {}]]);
  assert.deepEqual(flags(tnResults(level, 'live', { now: LAST })), [false, null, false, null, false, false]);
  // Closed with matches still out, the side with more points took it; with none in front, it ended level.
  assert.deepEqual(flags(tnResults(CUP_LIVE(), 'final', { now: LAST })), [true, 'a', false, null, false, false]);
  assert.deepEqual(flags(tnResults(level, 'final', { now: LAST })), [true, null, false, null, true, false]);
});

test('every point is in on the cup’s last day, once every ordinary match is decided and no session waits for its draw — V1’s engine says so whenever every match drawn so far is decided', () => {
  const won = [true, 'b', false, null, false, false];
  const ahead = [false, null, false, 'b', false, false];
  // Wellcom 2.5, Altai 1.5, every match decided: on the second day it is won without anybody closing it.
  const r = tnResults(CUP_OVER(), 'live', { now: LAST });
  assert.deepEqual(flags(r), won);
  assert.deepEqual([r.teams.a.points, r.teams.b.points, r.matches, r.played], [1.5, 2.5, 4, 4]);
  assert.deepEqual(sessionsOf(r), [['s1', { a: 1, b: 0 }, ['m1']], ['s2', { a: 0, b: 1 }, ['m2']], ['s3', { a: 0.5, b: 1.5 }, ['m3', 'm4']]]);
  assert.deepEqual(flags(tnResults(CUP_OVER(), 'live', { now: day('2026-09-06') })), won, 'from the last day’s first minute');
  // The same four matches decided on the first day: the second day’s may not be drawn yet, and nothing is won.
  assert.deepEqual(flags(tnResults(CUP_OVER(), 'live', { now: FIRST })), ahead);
  assert.deepEqual(flags(tnResults(CUP_OVER(), 'live', { now: day('2026-09-06') - 1 })), ahead);
  const v1 = tnResultModel(CUP_OVER(), { state: 'live' });
  assert.deepEqual([v1.complete, v1.winner], [true, 'b'], 'V1 has no day to ask');
  // On the last day with a session nobody is drawn in yet: its matches are still to come.
  const waiting = CUP_OVER();
  waiting.mp.sessions.s4 = { id: 's4', day: 2, number: 2, format: 'SINGLES', startTime: '13:00' };
  assert.deepEqual(flags(tnResults(waiting, 'live', { now: LAST })), ahead);
  // Closed, it is over whatever the day and whatever waits.
  assert.deepEqual(flags(tnResults(CUP_OVER(), 'final', { now: FIRST })), won);
  assert.deepEqual(flags(tnResults(waiting, 'final', { now: FIRST })), won);

  // A cup with nothing filled in but one match: its only day is its last; two teams nobody named, the match under no session.
  const bare = tnResults(CUP_BARE(), 'live', { now: FIRST });
  assert.deepEqual(flags(bare), [true, 'a', false, null, false, false]);
  assert.deepEqual([bare.teams.a.name, bare.teams.b.name, bare.teams.a.points, bare.teams.b.points], ['Team A', 'Team B', 1, 0]);
  assert.deepEqual(bare.sessions.map(s => [s.id, s.session, s.totals, s.matches.map(c => c.id)]), [[null, null, { a: 1, b: 0 }, ['m1']]]);
  assert.deepEqual(flags(tnResults(CUP_BARE(), 'live', { now: day('2026-09-05') - 1 })), [false, null, false, 'a', false, false]);
  // A record that names no day cannot say which is its last: it is taken at its matches’ word.
  const { startDate, ...undated } = CUP_BARE();
  assert.equal(startDate, '2026-09-05');
  assert.deepEqual(flags(tnResults(undated, 'live', { now: 0 })), [true, 'a', false, null, false, false]);
  assert.deepEqual(flags(tnResults({ ...undated, startDate: 'soon' }, 'live', { now: 0 })), [true, 'a', false, null, false, false]);
  assert.deepEqual(flags(tnResults(undated, 'live', { now: -1 })), [true, 'a', false, null, false, false], 'whatever the clock says');
});

test('level with every point in, a cup waits for its playoff; a playoff that is drawn says every point is in; its winner takes the cup, and the points stay level', () => {
  // Nothing is drawn for it yet: on the last day a playoff is owed, on the first nothing is said.
  assert.deepEqual(flags(tnResults(CUP_LEVEL(), 'live', { now: LAST })), [true, null, false, null, true, true]);
  assert.deepEqual(flags(tnResults(CUP_LEVEL(), 'live', { now: FIRST })), [false, null, false, null, false, false]);
  // The playoff is out on its first hole: whatever the day, the rest is played.
  for (const now of [FIRST, LAST]) assert.deepEqual(flags(tnResults(CUP_PLAYING_OFF(), 'live', { now })), [true, null, false, null, true, true]);
  // Closed as it stands, it ended level, and nothing more is owed.
  for (const make of [CUP_LEVEL, CUP_PLAYING_OFF]) assert.deepEqual(flags(tnResults(make(), 'final', { now: LAST })), [true, null, false, null, true, false]);
  for (const [state, now] of [['live', FIRST], ['live', LAST], ['final', LAST]]) {
    const r = tnResults(CUP_PLAYED_OFF(), state, { now });
    assert.deepEqual(flags(r), [true, 'b', true, null, false, false], state);
    assert.deepEqual([r.teams.a.points, r.teams.b.points], [1.5, 1.5]);
  }
  // A playoff's session with nobody drawn in it is not a session that waits: only its match says anything.
  const noMatch = CUP_LEVEL();
  noMatch.mp.sessions.sPo = { id: 'sPo', day: 2, number: 2, format: 'FOURSOMES', playoff: true };
  assert.deepEqual(flags(tnResults(noMatch, 'live', { now: LAST })), [true, null, false, null, true, true]);
});

test('the playoff’s session has no score, for a playoff pays no point — V1’s model hands it one of nothing each', () => {
  const r = tnResults(CUP_PLAYED_OFF(), 'final');
  assert.deepEqual(sessionsOf(r), [
    ['s1', { a: 1, b: 0 }, ['m1']], ['s2', { a: 0, b: 1 }, ['m2']], ['s3', { a: 0.5, b: 0.5 }, ['m3']], ['sPo', null, ['m4']]
  ]);
  const playoff = r.sessions[3];
  assert.equal(playoff.session.playoff, true);
  assert.deepEqual([playoff.matches[0].playoff, playoff.matches[0].state, playoff.matches[0].winner, playoff.matches[0].extraHoles], [true, 'COMPLETED', 'b', 1]);
  assert.deepEqual(tnResultModel(CUP_PLAYED_OFF(), { state: 'final' }).sessions[3].totals, { a: 0, b: 0 });
  // The sessions' scores add up to the cup's, the playoff apart.
  const sum = r.sessions.reduce((n, s) => ({ a: n.a + (s.totals?.a || 0), b: n.b + (s.totals?.b || 0) }), { a: 0, b: 0 });
  assert.deepEqual(sum, { a: r.teams.a.points, b: r.teams.b.points });
});

test('the sessions stand by day and number however they are kept, the matches by number; a match of no session, or of one that is gone, stands in a last block; a session nobody is drawn in is left out — V1’s model keeps it', () => {
  const r = tnResults(STRAY(), 'live', { now: LAST });
  assert.deepEqual(sessionsOf(r), [
    ['s1', { a: 1, b: 0 }, ['m5', 'm2']],          // the match numbered 9 after the one numbered 5
    ['s2', { a: 0.5, b: 0.5 }, ['m6']],            // the first day's second session, though it is kept before its first
    ['s3', { a: 0, b: 1 }, ['m1']],
    [null, { a: 1.5, b: 0.5 }, ['m3', 'm4']]       // one halved under no session, one won under a session that is gone
  ]);
  assert.equal(r.sessions[3].session, null);
  assert.deepEqual(r.sessions.slice(0, 3).map(s => s.session.id), ['s1', 's2', 's3']);
  assert.deepEqual([r.teams.a.points, r.teams.b.points, r.matches, r.played], [3, 2, 6, 5]);
  assert.deepEqual(flags(r), [false, null, false, 'a', false, false]);
  const v1 = tnResultModel(STRAY(), { state: 'live' });
  assert.deepEqual(v1.sessions.map(s => [s.id, s.matches.length]), [['s1', 2], ['s2', 1], ['s3', 1], ['s4', 0], [UNGROUPED, 2]]);
  // Every match stands in one block, and the blocks' scores add up to the cup's.
  assert.equal(r.sessions.reduce((n, s) => n + s.matches.length, 0), r.matches);
  assert.deepEqual(r.sessions.reduce((n, s) => ({ a: n.a + s.totals.a, b: n.b + s.totals.b }), { a: 0, b: 0 }), { a: 3, b: 2 });
});

test('a match and a session are known by the keys they are kept under — V1 reads the id written inside each, and loses a session that has none', () => {
  const tn = CUP_LIVE();
  tn.mp.matches.m1.id = 'other';
  delete tn.mp.sessions.s1.id;
  const r = tnResults(tn, 'live');
  assert.deepEqual(sessionsOf(r), [
    ['s1', { a: 1.5, b: 0.5 }, ['m1', 'm2']], ['s2', { a: 0, b: 0 }, ['m3', 'm4']], ['s3', { a: 0, b: 0 }, ['m5', 'm6']]
  ]);
  const v1 = tnResultModel(tn, { state: 'live' });
  assert.deepEqual(v1.sessions.map(s => [s.id, s.matches.map(m => m.id)]),
    [[undefined, []], ['s2', ['m3', 'm4']], ['s3', ['m5', 'm6']], [UNGROUPED, ['other', 'm2']]]);
});

test('a cup’s matches are the reader’s own where they play in them', () => {
  const mine = (viewer) => tnResults(CUP_LIVE(), 'live', { viewer, now: NOW }).sessions.flatMap(s => s.matches).map(c => c.mine);
  assert.deepEqual(mine(GAN), Array(6).fill(true));
  assert.deepEqual(mine(TEM), Array(6).fill(true));
  assert.deepEqual(mine(NOBODY), Array(6).fill(false));
  assert.deepEqual(mine(null), Array(6).fill(false));
  // And with nothing said of the reader or the moment, nobody's.
  assert.ok(tnResults(CUP_LIVE(), 'live').sessions.flatMap(s => s.matches).every(c => !c.mine && !c.canScore));
});

test('what a cup’s record holds that it should not is read past: what is no match is no match, what is no session is no session', () => {
  const tn = CUP_LIVE();
  tn.mp.matches.junk = 'x';
  tn.mp.matches.m7 = null;
  tn.mp.matches.m8 = 12;
  tn.mp.sessions.s9 = 'a word';
  tn.mp.matches.m3.sessionId = 'toString';      // a session no record can hold: the match names none
  tn.mp.sessions.undefined = { id: 'undefined', day: 3, number: 1, format: 'SINGLES' };   // and stands under no session for it
  const r = tnResults(tn, 'live');
  assert.deepEqual(sessionsOf(r), [
    ['s1', { a: 1.5, b: 0.5 }, ['m1', 'm2']], ['s2', { a: 0, b: 0 }, ['m4']], ['s3', { a: 0, b: 0 }, ['m5', 'm6']], [null, { a: 0, b: 0 }, ['m3']]
  ]);
  assert.deepEqual([r.matches, r.played], [6, 2]);
});

// ---- A draw of singles, worked out by hand ----

test('a draw of singles: everybody with a finished match in the order of their points, those level sharing a place, and whoever heads them', () => {
  const r = tnResults(ROUND_ROBIN(), 'live');
  // Ганболд and the guest each won one and halved the one between them; the other two lost theirs.
  assert.deepEqual(r.standings.map(x => [x.name, x.posLabel, x.rank, x.played, x.w, x.l, x.h, x.points]), [
    ['John Smith', 'T1', 1, 2, 1, 0, 1, 1.5], ['Ганболд Бат', 'T1', 1, 2, 1, 0, 1, 1.5],
    ['Тэмүүлэн Дорж', 'T3', 3, 1, 0, 1, 0, 0], ['Энхжин Сараа', 'T3', 3, 1, 0, 1, 0, 0]
  ]);
  assert.deepEqual(r.leaders.map(x => x.name), ['John Smith', 'Ганболд Бат']);
  assert.deepEqual([r.kind, r.state, r.matches, r.played, r.empty], ['singles', 'live', 3, 3, false]);
  // Whether those in front have won it is the tournament's state to say: every match drawn so far is decided between
  // two rounds of a draw too.
  assert.equal('over' in r, false);
  // One match in, one on the course: a place each.
  const two = tnResults(DRAW(), 'live');
  assert.deepEqual(two.standings.map(x => [x.name, x.posLabel]), [['John Smith', '1'], ['Энхжин Сараа', '2']]);
  assert.deepEqual([two.leaders.map(x => x.name), two.matches, two.played, two.empty], [['John Smith'], 2, 1, false]);
  // Nothing finished: nobody to name.
  const none = tnResults({ ...DRAW(), mp: { ...DRAW().mp, matches: { m1: DRAW().mp.matches.m1 } } }, 'live');
  assert.deepEqual([none.standings, none.leaders, none.empty, none.matches, none.played], [[], [], true, 1, 0]);
});

// ---- Where it parts from V1's model, on purpose ----

test('which results a tournament has is the list’s choice: match play with nothing drawn has the board its record holds — V1’s model goes by the format alone', () => {
  for (const tn of [OPEN(), SHEET(), SCRAMBLE(), FOURBALL(), null, undefined, {}]) assert.equal(resultsKind(tn), 'board');
  for (const tn of [CUP_LIVE(), CUP_OVER(), CUP_BARE(), CUP_OLD(), CUP_PLAYED_OFF()]) assert.equal(resultsKind(tn), 'cup');
  assert.equal(resultsKind(DRAW()), 'singles');
  // A draw somebody left on stroke play makes no cup of it.
  assert.equal(resultsKind({ ...OPEN(), mp: CUP_LIVE().mp }), 'board');

  const empty = CUP_EMPTY();
  assert.equal(resultsKind(empty), 'board');
  const v1 = tnResultModel(empty, { state: 'final' });
  assert.deepEqual([v1.kind, v1.matches, v1.teams.a.points, v1.teams.b.points], ['ryder', 0, 0, 0], 'V1 sets two teams out with no point and no match');
  assert.deepEqual([tnResults(empty, 'final').kind, tnResults(empty, 'final').empty], ['board', true]);

  // An old cup typed in as a board: the list names its winner, and the results are that board.
  const typed = { ...CUP_EMPTY(), par: 72, rounds: 2, entries: SHEET().entries };
  const r = tnResults(typed, 'final');
  assert.deepEqual([r.kind, r.empty, names(r.boards[0].leaders)], ['board', false, ['Бат Ганболд']]);
  assert.deepEqual(names(tnResult(typed, 'final').segments[0].won), ['Бат Ганболд']);
  assert.equal(tnResultModel(typed, { state: 'final' }).kind, 'ryder');
  // Every record: a cup or a draw where the list reads one, a board where it reads a board.
  for (const [name, tn] of EVERY) {
    for (const state of ['live', 'final']) {
      const listed = tnResult(tn, state);
      const kind = tnResults(tn, state).kind;
      if (listed) assert.equal(kind, listed.kind, name);
      else assert.ok(kind === 'singles' || tnResults(tn, state).empty || kind === 'cup', name);
    }
  }
});

test('a tournament still to come has no results, whatever was left on its record — V1’s model ranks the cards it finds there', () => {
  const tn = OPEN({ status: 'upcoming', scores: ALL_IN() });
  assert.equal(tnResults(tn, 'upcoming').empty, true);
  assert.equal(tnResults(tn, 'live').empty, false);
  assert.deepEqual(names(tnResultModel(tn, { state: 'upcoming' }).boards[0].leaders), ['Ганболд Бат'], 'V1 names who leads');
  assert.equal(tnResult(tn, 'upcoming'), null, 'the list names nobody for it either');
  assert.equal(tnResults(CUP_LIVE(), 'upcoming').empty, true);
  assert.equal(tnResults(ROUND_ROBIN(), 'upcoming').empty, true);
});

test('a team’s members are those the roster itself holds, by the names that are words — V1’s line reads a name off whatever the key finds', () => {
  const tn = SCRAMBLE();
  tn.sp.players.u_smith.name = 5;
  tn.sp.players.p_blank = { name: '' };
  tn.sp.players.p_null = null;
  tn.sp.players.p_word = 'a word';
  tn.sp.players[7] = { name: 'Seven' };
  // A member's key is a word: the number 7 is nobody's, whoever is kept under «7».
  const entry = { memberIds: ['u_gan', 'constructor', 'toString', 'u_none', 7, 'p_blank', 'p_null', 'p_word', 'u_smith', 'u_tem'] };
  assert.deepEqual(lineMembers(tn, entry), ['Ганболд Бат', 'Тэмүүлэн Дорж']);
  // V1's line (src/tournament-results-page.js: membersOf), word for word.
  const membersOf = (t, e) => (e.memberIds || []).map(id => t?.sp?.players?.[id]?.name || '').filter(Boolean);
  assert.deepEqual(membersOf(tn, entry), ['Ганболд Бат', 'Object', 'toString', 'Seven', 5, 'Тэмүүлэн Дорж']);
  for (const [t, e] of [[tn, null], [tn, {}], [tn, { memberIds: 'u_gan' }], [null, entry], [{}, entry], [{ sp: { players: 'all' } }, entry]]) {
    assert.deepEqual(lineMembers(t, e), []);
  }
});

// ---- The whole of it ----

test('nothing here changes the record it is given, and the same record read twice says the same', () => {
  for (const [name, tn] of EVERY) {
    const before = JSON.stringify(tn);
    for (const state of STATES) {
      const once = JSON.stringify(tnResults(tn, state, { viewer: GAN, now: NOW }));
      assert.equal(JSON.stringify(tnResults(tn, state, { viewer: GAN, now: NOW })), once, name);
      resultsKind(tn);
    }
    assert.equal(JSON.stringify(tn), before, name);
  }
});
