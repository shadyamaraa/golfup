import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WEEK_DAYS, homeBoard } from '../src/model/home.ts';

// 2026-12-22 12:00 in Ulaanbaatar.
const NOW = Date.parse('2026-12-22T04:00:00Z');
const game = (date: string, time: string, players: string[], more: Record<string, unknown> = {}) => ({
  date, time, location: 'Sky Resort Golf Club', createdBy: 'a', groups: [players.map(id => ({ id, name: id }))], ...more,
});

test('the panel counts today and the six days after it, a deleted game and a day outside the week left out', () => {
  const b = homeBoard({
    g1: game('2026-12-22', '14:00', ['a', 'b']),
    g2: game('2026-12-22', '09:00', ['c']),
    g3: game('2026-12-24', '10:00', ['a', 'b', 'c']),
    gone: game('2026-12-22', '11:00', ['a'], { status: 'deleted' }),
    before: game('2026-12-21', '10:00', ['a']),
    after: game('2026-12-29', '10:00', ['a']),
  }, null, NOW);
  assert.equal(b.today, '2026-12-22');
  assert.deepEqual(b.todayGames.map(g => g.id), ['g2', 'g1'], 'in the order they tee off');
  assert.equal(b.todayPlayers, 3);
  assert.equal(b.week.length, WEEK_DAYS);
  assert.deepEqual(b.week.map(d => d.day), ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
  assert.deepEqual(b.week.map(d => d.games), [2, 0, 1, 0, 0, 0, 0]);
  assert.deepEqual(b.week.map(d => d.players), [3, 0, 3, 0, 0, 0, 0]);
  assert.equal(b.weekGames, 3);
  assert.equal(b.weekPlayers, 6);
  assert.equal(b.weekMost, 2);
});

test('the panel counts the members, those on hold by name, and those who joined in the last seven days', () => {
  const b = homeBoard(null, {
    a: { firstName: 'Бат', status: 'hold', createdAt: Date.parse('2026-01-01T00:00:00Z') },
    b: { firstName: 'Анар', createdAt: Date.parse('2026-12-20T00:00:00Z') },
    c: { firstName: 'Сүх', status: 'hold' },
  }, NOW);
  assert.equal(b.members, 3);
  assert.deepEqual(b.held.map(m => m.id).sort(), ['a', 'c']);
  assert.equal(b.joinedLately, 1);
});

test('nothing read is an empty panel, not a fault', () => {
  for (const raw of [null, undefined, 'x', 7, []]) {
    const b = homeBoard(raw, raw, NOW);
    assert.equal(b.todayGames.length, 0);
    assert.equal(b.weekGames, 0);
    assert.equal(b.weekMost, 0);
    assert.equal(b.members, 0);
    assert.equal(b.week.length, WEEK_DAYS);
  }
});
