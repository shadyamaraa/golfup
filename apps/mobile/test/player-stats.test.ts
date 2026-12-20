import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Game } from '../src/data/games.ts';
import { HOLE_KINDS, playerStats, shareText, statYears } from '../src/stats/player-stats.ts';

const now = new Date('2026-05-15T08:00:00').getTime();
const P = (id: string) => ({ id, name: id });
// Sky Resort's front nine: par 5-4-4-3-5-4-4-3-4 = 36.
const FRONT = [5, 4, 4, 3, 5, 4, 4, 3, 4];
const card = (diffs: number[], pars = FRONT) => Object.fromEntries(diffs.map((d, i) => [String(i + 1), pars[i % pars.length] + d]));
const nine = (id: string, date: string, diffs: number[], over: Partial<Game> = {}): Game => ({
  id, date, time: '10:00', location: 'Sky Resort Golf Club', holes: 'front9', finishedAt: 1,
  createdBy: 'org', groupSize: 4, groups: [[P('org'), P('me')]], scores: { me: { holes: card(diffs) } }, ...over,
});
const zeros = (n: number) => Array.from({ length: n }, () => 0);
const eighteen = (id: string, date: string, over: number, extra: Partial<Game> = {}): Game => {
  const g = nine(id, date, [], { holes: 'full18', ...extra });
  const holes: Record<string, number> = {};
  for (let n = 1; n <= 18; n++) holes[n] = 4 + (n <= over ? 1 : 0);
  return { ...g, scores: { me: { holes } } } as Game;
};

test('a nine: its holes are counted by how they went, the round is no 18-hole round', () => {
  const st = playerStats([nine('a', '2026-05-10', [-2, -1, 0, 0, 1, 2, 3, 0, 0])], 'me', { now });
  assert.equal(st.rounds.length, 1);
  assert.equal(st.rounds[0].total, 36 + 3);
  assert.equal(st.rounds[0].toPar, 3);
  assert.equal(st.full, 0);
  assert.equal(st.average, null);
  assert.equal(st.best, null);
  assert.deepEqual(st.holes, { eagle: 1, birdie: 1, par: 4, bogey: 1, other: 2 });
  assert.equal(st.holesCounted, 9);
  assert.deepEqual(st.last, []);
});

test('18-hole rounds: the mean to one place, the lowest (the earlier of two level), the last five oldest first', () => {
  const games = [
    eighteen('r1', '2026-04-01', 10), eighteen('r2', '2026-04-08', 6), eighteen('r3', '2026-04-15', 9),
    eighteen('r4', '2026-04-22', 6), eighteen('r5', '2026-04-29', 12), eighteen('r6', '2026-05-06', 7),
  ];
  const st = playerStats(games, 'me', { now });
  assert.equal(st.full, 6);
  // 4 a hole, 72, plus the overs: 82, 78, 81, 78, 84, 79 → 482 / 6 = 80.33…
  assert.equal(st.average, 80.3);
  assert.equal(st.best?.id, 'r2');
  assert.deepEqual(st.last.map(r => r.id), ['r2', 'r3', 'r4', 'r5', 'r6']);
  assert.deepEqual(st.rounds.map(r => r.id), ['r6', 'r5', 'r4', 'r3', 'r2', 'r1']);
});

test('only finished cards make rounds; an unfinished card still gives its holes', () => {
  const half = nine('h', '2026-05-10', [0, 0, 0]);
  const st = playerStats([half], 'me', { now });
  assert.equal(st.rounds.length, 0);
  assert.equal(st.holes.par, 3);
});

test('not the member\'s: not in a flight, a team\'s one ball, a game not over, no member', () => {
  const g = nine('a', '2026-05-10', zeros(9));
  assert.equal(playerStats([g], 'someone', { now }).rounds.length, 0);
  assert.equal(playerStats([g], undefined, { now }).rounds.length, 0);
  assert.equal(playerStats([g], '', { now }).rounds.length, 0);
  assert.equal(playerStats([nine('s', '2026-05-10', zeros(9), { format: 'scramble' } as Partial<Game>)], 'me', { now }).rounds.length, 0);
  assert.equal(playerStats([nine('f', '2026-05-20', zeros(9), { finishedAt: undefined })], 'me', { now }).rounds.length, 0);
  assert.equal(playerStats(null, 'me', { now }).holesCounted, 0);
  assert.equal(playerStats([null as unknown as Game, g], 'me', { now }).rounds.length, 1);
});

test('a span of one year, and the years there are', () => {
  const games = [nine('a', '2025-09-10', zeros(9)), nine('b', '2026-05-10', zeros(9)), nine('c', '2024-06-01', zeros(9))];
  assert.deepEqual(playerStats(games, 'me', { now, span: { year: 2026 } }).rounds.map(r => r.id), ['b']);
  assert.deepEqual(playerStats(games, 'me', { now, span: { year: 2025 } }).rounds.map(r => r.id), ['a']);
  assert.equal(playerStats(games, 'me', { now, span: 'all' }).rounds.length, 3);
  assert.deepEqual(statYears(games, 'me', now), [2026, 2025, 2024]);
});

test('a stroke written wrongly is no stroke', () => {
  const g = nine('w', '2026-05-10', zeros(9));
  const holes = { ...(g.scores as any).me.holes, 3: 'x', 4: -2, 5: 2.5, 6: 99 };
  const st = playerStats([{ ...g, scores: { me: { holes } } } as Game], 'me', { now });
  assert.equal(st.rounds.length, 0);
  assert.equal(st.holesCounted, 5);
});

test('a course with no card: the round counts, its par is not known', () => {
  const g = nine('x', '2026-05-10', zeros(9), { location: 'Some Other Course' });
  const st = playerStats([g], 'me', { now });
  assert.equal(st.rounds.length, 1);
  assert.equal(st.rounds[0].toPar, null);
  assert.equal(st.holesCounted, 0);
});

test('shares', () => {
  assert.equal(shareText(1, 3), '33%');
  assert.equal(shareText(0, 0), '—');
  assert.deepEqual(HOLE_KINDS, ['eagle', 'birdie', 'par', 'bogey', 'other']);
});
