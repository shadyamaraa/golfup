import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GHIN_STAGE, ghinVisibleTo } from '@ubgolf/core/ghin';
import { greetingKey, dayLabel, mainCard, upcoming, handicapBlock, scoreTarget, seesHandicapIndex, heroRoster } from '../src/home/home-model.ts';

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

test('«Оноо руу» leads to the member\'s own flight\'s scores, in every format', () => {
  const g = { id: 'g1', groups: [[{ id: 'x' }], [{ id: 'y' }, { id: 'me' }]] };
  assert.equal(scoreTarget(g, 'me'), 2);
  assert.equal(scoreTarget(g, 'x'), 1);
  for (const format of ['stroke', 'match', 'foursome', 'scramble']) assert.equal(scoreTarget({ ...g, format }, 'me'), 2, format);
  // The organiser who does not play, someone on the waiting list: no flight of their own.
  assert.equal(scoreTarget({ ...g, createdBy: 'org', waitingList: [{ id: 'w' }] }, 'org'), null);
  assert.equal(scoreTarget({ ...g, waitingList: [{ id: 'w' }] }, 'w'), null);
  assert.equal(scoreTarget({ id: 'g2' }, 'me'), null);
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

test('handicap block: data from GHIN\'s staging copy is marked as a trial', () => {
  assert.equal(handicapBlock({ hi: '14.2', env: 'staging' }, null).trial, true);
  assert.equal(handicapBlock({ hi: '14.2' }, { env: 'staging', revision: [] }).trial, true);
  assert.equal(handicapBlock({ hi: '14.2', env: 'production' }, { env: 'production' }).trial, false);
  assert.equal(handicapBlock(null, null).trial, false);
});

test('the Handicap Index block is shown to whoever V1 shows GHIN to, with a GHIN number', () => {
  const admin = { role: 'admin', ghinNumber: '1234567' };
  const member = { role: 'user', ghinNumber: '01234567' };
  // One switch for V1 and V2: whatever it is set to, both follow it.
  assert.equal(seesHandicapIndex(admin), ghinVisibleTo(GHIN_STAGE, admin));
  assert.equal(seesHandicapIndex(member), ghinVisibleTo(GHIN_STAGE, member));
  // No GHIN number, no block — the app has no index of its own to show instead.
  assert.equal(seesHandicapIndex({ role: 'admin' }), false);
  assert.equal(seesHandicapIndex({ role: 'admin', ghinNumber: '12' }), false);
  assert.equal(seesHandicapIndex(null), false);
});

test('local day is the phone calendar day', async () => {
  const { localDay } = await import('../src/home/home-model.ts');
  assert.equal(localDay(new Date('2026-05-15T23:30:00')), '2026-05-15');
});

test('the next game\'s players: names as the game carries them, the member\'s flight first', () => {
  const g = {
    id: 'g', groupSize: 4, hcp: { b: 14, c: NaN },
    groups: [[{ id: 'a', name: 'Энхбат Д.' }, { id: 'b', name: 'Номин &amp; Co' }], { 0: { id: 'me', name: 'Тэмүүлэн' }, 1: { id: 'c', name: '' } }],
    waitingList: [{ id: 'w' }, null],
  };
  const r = heroRoster(g, 'me');
  assert.equal(r.waiting, 1);
  assert.deepEqual(r.flights.map(f => [f.n, f.free, f.players.map(p => p.id)]), [[2, 2, ['me', 'c']], [1, 2, ['a', 'b']]]);
  const [me, c] = r.flights[0].players;
  assert.equal(me.you, true); assert.equal(me.name, 'Тэмүүлэн'); assert.equal(me.initials, 'Т');
  assert.equal(c.name, '—'); assert.equal(c.hcp, null);
  const b = r.flights[1].players[1];
  assert.equal(b.name, 'Номин & Co'); assert.equal(b.hcp, 14); assert.equal(b.you, false);
  assert.deepEqual(heroRoster({ id: 'x' }, 'me'), { flights: [{ n: 1, players: [], free: 4 }], waiting: 0 });
});
