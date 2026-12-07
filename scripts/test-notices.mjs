// scripts/test-notices.mjs
// Counting a member's notifications (packages/core/src/notices.js): which
// ones still stand, and that several about one game count once. V1's header
// bell and the V2 app's Account tab both show this number, so it is held
// here to what V1's page worked out before the rule was shared.
// Run with: npm run test:mp

import test from 'node:test';
import assert from 'node:assert/strict';
import { activeNoticeCount, noticeExpired } from '../packages/core/src/notices.js';

// What V1's page did inline (src/app.js, activeNotifCount and the list's own
// «expired» filter) before the two moved here.
const oldCount = (notifs, now) => {
  if (!notifs) return 0;
  const fresh = notifs.filter(n => {
    if (!n.gameDate || !n.gameTime) return true;
    return new Date(`${n.gameDate}T${n.gameTime.padStart(5, '0')}`).getTime() >= now;
  });
  return new Set(fresh.map(n => n.gameId || n.id)).size;
};
const oldExpired = (n, now) => {
  if (!n.gameDate || !n.gameTime) return false;
  return new Date(`${n.gameDate}T${n.gameTime.padStart(5, '0')}`).getTime() < now;
};

const now = new Date('2026-05-15T13:30:00').getTime();
const notice = (id, more = {}) => ({ id, type: 'new_game', createdAt: 1, ...more });

const SAMPLES = [
  notice('n1', { type: 'invite', gameId: 'g1', gameDate: '2026-05-16', gameTime: '09:20' }),   // tomorrow
  notice('n2', { type: 'player_joined', gameId: 'g1', gameDate: '2026-05-16', gameTime: '09:20' }),
  notice('n3', { gameId: 'g2', gameDate: '2026-05-15', gameTime: '13:30' }),                    // starts this minute
  notice('n4', { gameId: 'g3', gameDate: '2026-05-15', gameTime: '13:29' }),                    // a minute ago
  notice('n5', { gameId: 'g4', gameDate: '2026-05-15', gameTime: '9:05' }),                     // an hour written short
  notice('n6', { gameId: 'g5', gameDate: '2026-05-15', gameTime: '14:00' }),
  notice('n7', { type: 'tn_sched', title: 'R2' }),                                              // names no game
  notice('n8', { type: 'tn_sched', kind: 'coach', gameDate: '2026-05-14' }),                    // a date and no time
  notice('n9', { gameId: 'g6', gameDate: 'soon', gameTime: '10:00' }),                          // a date nobody can read
];

test('the count is V1\'s: every sample, alone and together', () => {
  for (const n of SAMPLES) assert.equal(activeNoticeCount([n], now), oldCount([n], now), n.id);
  assert.equal(activeNoticeCount(SAMPLES, now), oldCount(SAMPLES, now));
  assert.equal(activeNoticeCount(SAMPLES, now), 5, 'g1 once, g2, g5, and the two that name no game');
});

test('«expired» is V1\'s: every sample', () => {
  for (const n of SAMPLES) assert.equal(noticeExpired(n, now), oldExpired(n, now), n.id);
  assert.deepEqual(SAMPLES.filter(n => noticeExpired(n, now)).map(n => n.id), ['n4', 'n5']);
});

test('a notice about a game stands until the minute the game starts', () => {
  const n = notice('a', { gameId: 'g', gameDate: '2026-05-15', gameTime: '13:30' });
  assert.equal(activeNoticeCount([n], now), 1);
  assert.equal(activeNoticeCount([n], now + 1), 0);
  assert.equal(noticeExpired(n, now), false);
  assert.equal(noticeExpired(n, now + 1), true);
});

test('several notices about one game count once; notices that name no game count each', () => {
  const g = { gameId: 'g', gameDate: '2026-05-16', gameTime: '09:20' };
  assert.equal(activeNoticeCount([notice('a', g), notice('b', g), notice('c', g)], now), 1);
  assert.equal(activeNoticeCount([notice('a'), notice('b'), notice('c')], now), 3);
});

test('a game with no date still counts once for all its notices', () => {
  assert.equal(activeNoticeCount([notice('a', { gameId: 'g' }), notice('b', { gameId: 'g' })], now), 1);
});

// As V1 has it: a date that cannot be read is neither past nor still to come,
// so the notice stays in the list and is left out of the count.
test('a date nobody can read: listed, not counted', () => {
  const n = notice('a', { gameId: 'g', gameDate: 'soon', gameTime: '10:00' });
  assert.equal(noticeExpired(n, now), false);
  assert.equal(activeNoticeCount([n], now), 0);
});

test('nothing to count: no list, an empty one', () => {
  assert.equal(activeNoticeCount(null, now), 0);
  assert.equal(activeNoticeCount(undefined, now), 0);
  assert.equal(activeNoticeCount([], now), 0);
});

// Anyone can write under notifications/, so a record need not be whole.
// V1's page stopped on these; the shared rule reads past them.
test('a record that is not whole does not stop the count', () => {
  const odd = [null, notice('a', { gameId: 'g', gameDate: '2026-05-16', gameTime: 920 }), notice('b')];
  assert.equal(activeNoticeCount(odd, now), 1, 'the hole, a time that is a number, and one good notice');
  assert.equal(noticeExpired(null, now), false);
  assert.equal(noticeExpired(notice('a', { gameDate: '2026-05-14', gameTime: 920 }), now), false);
});
