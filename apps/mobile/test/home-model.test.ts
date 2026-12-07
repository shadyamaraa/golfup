import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greetingKey, dayLabel, mainCard, upcoming, openInvites, handicapBlock } from '../src/home/home-model.ts';

const words = { today: 'Өнөөдөр', tomorrow: 'Маргааш' };
const now = new Date('2026-05-15T08:00:00');
const ms = now.getTime();

test('greeting follows the hour', () => {
  assert.equal(greetingKey(new Date('2026-05-15T07:00:00')), 'goodMorning');
  assert.equal(greetingKey(new Date('2026-05-15T14:00:00')), 'goodDay');
  assert.equal(greetingKey(new Date('2026-05-15T21:00:00')), 'goodEvening');
});

test('day label: today, tomorrow, then weekday and date', () => {
  assert.equal(dayLabel('2026-05-15', now, words), 'Өнөөдөр · Ба 5/15');
  assert.equal(dayLabel('2026-05-16', now, words), 'Маргааш · Бя 5/16');
  assert.equal(dayLabel('2026-05-18', now, words), 'Да 5/18');
});

const games = [
  { id: 'a', date: '2026-05-16', time: '09:20', groupSize: 4, groups: [[{ id: 'me' }, { id: 'x' }]] },
  { id: 'b', date: '2026-05-20', time: '10:00', createdBy: 'me', groupSize: 4, groups: [[]] },
  { id: 'c', date: '2026-05-17', time: '10:40', groupSize: 4, groups: [[{ id: 'y' }]] },
];

test('main card is the soonest of my games, with players and places', () => {
  const c = mainCard(games, 'me', ms)!;
  assert.equal(c.game.id, 'a');
  assert.equal(c.live, false);
  assert.equal(c.players, 2);
  assert.equal(c.slots, 4);
  assert.deepEqual(upcoming(games, 'me', ms).map(g => g.id), ['b']);
  assert.equal(mainCard(games, 'nobody', ms), null);
});

test('open invites: a coming game I am not in, once per game', () => {
  const notices = [
    { id: 'n1', type: 'invite', gameId: 'c', from: 'Ганзориг' },
    { id: 'n2', type: 'invite', gameId: 'c', from: 'Ганзориг' },
    { id: 'n3', type: 'invite', gameId: 'a' },          // already in it
    { id: 'n4', type: 'new_game', gameId: 'c' },
    { id: 'n5', type: 'invite', gameId: 'gone' },
  ];
  assert.deepEqual(openInvites(notices, games, 'me', ms).map(x => x.notice.id), ['n1']);
});

test('handicap block: index text and up to 20 counted cells', () => {
  const scores = { revision: Array.from({ length: 22 }, (_, i) => ({ score: 80 + i, diff: 10 + i / 10, used: i % 2 === 0, date: '2026-05-01' })) };
  const b = handicapBlock({ hi: '14.2' }, scores);
  assert.equal(b.index, '14.2');
  assert.equal(b.cells.length, 20);
  assert.equal(b.cells[0].score, '80');
  assert.equal(b.cells[0].used, true);
  assert.equal(handicapBlock(null, null).index, '—');
});

test('local day is the phone calendar day', async () => {
  const { localDay } = await import('../src/home/home-model.ts');
  assert.equal(localDay(new Date('2026-05-15T23:30:00')), '2026-05-15');
});
