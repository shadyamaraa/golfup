// packages/core/src/game-time.js — when a game is played and whose it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameStartMs, isGamePast, isGameLive, isMyGame, countAllPlayers, myComingGames, ABANDON_AFTER_MS } from '../packages/core/src/game-time.js';

const at = (date, time) => new Date(`${date}T${time}`).getTime();

test('start time pads a short hour', () => {
  assert.equal(gameStartMs({ date: '2026-05-16', time: '9:20' }), at('2026-05-16', '09:20'));
});

test('a game is live from its tee time until finished or abandoned', () => {
  const g = { date: '2026-05-16', time: '09:20' };
  const t0 = at('2026-05-16', '09:20');
  assert.equal(isGameLive(g, t0 - 1), false);
  assert.equal(isGameLive(g, t0 + 1), true);
  assert.equal(isGamePast(g, t0 + ABANDON_AFTER_MS), true);
  assert.equal(isGamePast({ ...g, finishedAt: 1 }, t0 - 1), true);
  assert.equal(isGamePast({ date: 'x' }, t0), true);
});

test('my game: made it, in a group (array or object), or waiting', () => {
  assert.equal(isMyGame({ createdBy: 'u1' }, 'u1'), true);
  assert.equal(isMyGame({ groups: { 0: { 0: { id: 'u1' } } } }, 'u1'), true);
  assert.equal(isMyGame({ groups: [[{ id: 'u2' }]], waitingList: [{ id: 'u1' }] }, 'u1'), true);
  assert.equal(isMyGame({ groups: [[{ id: 'u2' }]] }, 'u1'), false);
  assert.equal(isMyGame({ createdBy: 'u1' }, null), false);
});

test('players are counted in groups and on the waiting list', () => {
  assert.equal(countAllPlayers({ groups: [[{ id: 'a' }, { id: 'b' }], [{ id: 'c' }]], waitingList: [{ id: 'd' }] }), 4);
});

test('coming games: mine, not past, soonest first', () => {
  const now = at('2026-05-16', '08:00');
  const games = [
    { id: 'later', date: '2026-05-18', time: '10:00', createdBy: 'u1' },
    { id: 'soon', date: '2026-05-16', time: '09:20', groups: [[{ id: 'u1' }]] },
    { id: 'past', date: '2026-05-10', time: '09:00', createdBy: 'u1' },
    { id: 'other', date: '2026-05-17', time: '09:00', createdBy: 'u2' },
    { id: 'gone', date: '2026-05-17', time: '09:00', createdBy: 'u1', status: 'deleted' },
  ];
  assert.deepEqual(myComingGames(games, 'u1', now).map(x => x.g.id), ['soon', 'later']);
});
