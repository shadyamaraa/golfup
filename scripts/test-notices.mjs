// scripts/test-notices.mjs
// A member's notifications (packages/core/src/notices.js): which ones still
// stand, that several about one game count once and fold into one row, and
// which page a notice may open. V1's header bell and home list go by these
// rules and the V2 app's notices screen is built on them, so they are held
// here to what V1's page worked out before each rule was shared.
// Run with: npm run test:mp

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activeNoticeCount, noticeExpired, noticeStartMs,
  NOTICE_RANK, leadOrder, noticeGroups, noticeHasOwnWords, noticePage,
} from '../packages/core/src/notices.js';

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

// ---- When a notice's game starts ----

test('the start a notice names: read as V1 reads it, null when it names none or cannot be read', () => {
  assert.equal(noticeStartMs(notice('a', { gameDate: '2026-05-16', gameTime: '09:20' })), new Date('2026-05-16T09:20').getTime());
  assert.equal(noticeStartMs(notice('a', { gameDate: '2026-05-16', gameTime: '9:05' })), new Date('2026-05-16T09:05').getTime());
  assert.equal(noticeStartMs(notice('a')), null);
  assert.equal(noticeStartMs(notice('a', { gameDate: '2026-05-16' })), null);
  assert.equal(noticeStartMs(notice('a', { gameDate: 'soon', gameTime: '10:00' })), null);
  assert.equal(noticeStartMs(notice('a', { gameDate: '2026-05-16', gameTime: 920 })), null);
  assert.equal(noticeStartMs(null), null);
});

// ---- One row a game ----

// What V1's page did inline (src/app.js, renderNotifications) before the
// grouping moved here.
const oldGroups = (active) => {
  const byGame = new Map();
  for (const n of active) {
    const key = n.gameId || n.id;
    if (!byGame.has(key)) byGame.set(key, []);
    byGame.get(key).push(n);
  }
  const typeRank = { invite: 0, new_game: 1, game_deleted: 2, game_updated: 3, player_joined: 4, player_left: 5 };
  return [...byGame.values()].map(group => {
    group.sort((a, b) => ((typeRank[a.type] ?? 9) - (typeRank[b.type] ?? 9)) || ((b.createdAt || 0) - (a.createdAt || 0)));
    return { ...group[0], groupIds: group.map(n => n.id), extraCount: group.length - 1 };
  }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

const LIST = [
  { id: 'a1', type: 'player_joined', gameId: 'g1', from: 'Билгүүн', createdAt: 50 },
  { id: 'a2', type: 'new_game', gameId: 'g1', from: 'Энхбат', createdAt: 10 },
  { id: 'a3', type: 'player_left', gameId: 'g1', from: 'Номин', createdAt: 60 },
  { id: 'b1', type: 'game_updated', gameId: 'g2', changes: 'Цаг: 14:00 → 15:00', createdAt: 40 },
  { id: 'b2', type: 'game_deleted', gameId: 'g2', createdAt: 45 },
  { id: 'c1', type: 'invite', gameId: 'g3', from: 'Ганзориг', createdAt: 5 },
  { id: 'c2', type: 'invite', gameId: 'g3', from: 'Тэмүүлэн', createdAt: 7 },
  { id: 'c3', type: 'player_joined', gameId: 'g3', createdAt: 90 },
  { id: 'd1', type: 'mcup', title: 'Match №3', gameId: 'tn:t1', tnId: 't1', createdAt: 70 },
  { id: 'd2', type: 'mcup', title: 'Match №4', gameId: 'tn:t1', tnId: 't1', createdAt: 80 },
  { id: 'e1', type: 'tn_sched', kind: 'coach', title: 'Хичээлийн сануулга', link: '#/coaching', createdAt: 30 },
  { id: 'e2', type: 'tn_sched', kind: 'coach', title: 'Хичээлийн сануулга', link: '#/coaching', createdAt: 31 },
  { id: 'f1', type: 'something_new', gameId: 'g4' },
];

test('the rows are V1\'s: the same leaders, the same folded notices, the same order', () => {
  assert.deepEqual(noticeGroups(LIST), oldGroups(LIST));
  assert.deepEqual(noticeGroups(LIST.slice().reverse()), oldGroups(LIST.slice().reverse()));
  assert.deepEqual(noticeGroups([]), []);
});

test('a game is one row, led by what matters most; a notice that names no game is its own row', () => {
  const rows = noticeGroups(LIST);
  const row = (id) => rows.find(r => r.groupIds.includes(id));
  // A new game before whoever joined or left it, however much later they did;
  // and who joined before who left.
  assert.equal(row('a1').id, 'a2');
  assert.deepEqual(row('a1').groupIds, ['a2', 'a1', 'a3']);
  assert.equal(row('a1').extraCount, 2);
  // Cancelled before changed.
  assert.equal(row('b1').id, 'b2');
  // An invitation before everything, the newest of two.
  assert.equal(row('c1').id, 'c2');
  assert.equal(row('c1').extraCount, 2);
  // A tournament's results fold by tournament, the newest leading.
  assert.equal(row('d1').id, 'd2');
  // Two lesson reminders name no game: two rows.
  assert.equal(row('e1').extraCount, 0);
  assert.equal(row('e2').extraCount, 0);
  // Newest leader first; a row with no date last.
  assert.deepEqual(rows.map(r => r.id), ['d2', 'b2', 'e2', 'e1', 'a2', 'c2', 'f1']);
});

test('the list given is not changed by folding it', () => {
  const before = JSON.stringify(LIST);
  noticeGroups(LIST);
  assert.equal(JSON.stringify(LIST), before);
});

test('lead order: by kind, then the newest; a kind nobody ranked comes last', () => {
  assert.deepEqual(Object.keys(NOTICE_RANK), ['invite', 'new_game', 'game_deleted', 'game_updated', 'player_joined', 'player_left']);
  const sorted = (list) => list.slice().sort(leadOrder).map(n => n.id);
  assert.deepEqual(sorted([{ id: 'x', type: 'player_left', createdAt: 9 }, { id: 'y', type: 'invite', createdAt: 1 }]), ['y', 'x']);
  assert.deepEqual(sorted([{ id: 'x', type: 'invite', createdAt: 1 }, { id: 'y', type: 'invite', createdAt: 2 }]), ['y', 'x']);
  assert.deepEqual(sorted([{ id: 'x', type: 'mcup', createdAt: 9 }, { id: 'y', type: 'player_left', createdAt: 1 }]), ['y', 'x']);
  // A kind that is a word of the language itself is no kind the table knows.
  assert.deepEqual(sorted([{ id: 'x', type: 'constructor', createdAt: 9 }, { id: 'y', type: 'player_left', createdAt: 1 }]), ['y', 'x']);
  assert.deepEqual(sorted([{ id: 'x', createdAt: 1 }, { id: 'y' }, { id: 'z', createdAt: 2 }]), ['z', 'x', 'y']);
});

test('a hole in the list is read past', () => {
  assert.deepEqual(noticeGroups([null, { id: 'a', type: 'invite', gameId: 'g', createdAt: 1 }, undefined]).map(r => r.id), ['a']);
  assert.deepEqual(noticeGroups(null), []);
});

// ---- Notices that carry their own words, and the page a notice opens ----

test('a tournament\'s notices and a lesson\'s carry their own words; a game\'s do not', () => {
  for (const type of ['mcup', 'tn_tee', 'tn_sched']) assert.equal(noticeHasOwnWords({ type }), true, type);
  for (const type of ['invite', 'new_game', 'player_joined', 'player_left', 'game_updated', 'game_deleted', 'other', undefined]) {
    assert.equal(noticeHasOwnWords({ type }), false, String(type));
  }
  assert.equal(noticeHasOwnWords(null), false);
});

// What V1's page did inline (src/app.js, notifPage) before the rule moved here.
const oldPage = (n) => {
  const link = String(n?.link || '');
  return /^#\/[a-z][\w/-]*$/i.test(link) ? link : '';
};

test('the page a notice opens: a plain route of the app and nothing else', () => {
  const LINKS = [
    '#/coaching', '#/tournament/tn_1_ab', '#/orders/o_1', '#/Coaching',
    '', undefined, null, 42, '#/', '#coaching', '/coaching', 'https://example.com', 'javascript:alert(1)',
    '#/coaching?x=1', '#/coaching#x', '#/a b', '#/../admin', '#/1st', ' #/coaching', '#/coaching\n',
  ];
  for (const link of LINKS) assert.equal(noticePage({ link }), oldPage({ link }), String(link));
  assert.equal(noticePage({ link: '#/coaching' }), '#/coaching');
  assert.equal(noticePage({ link: 'https://example.com' }), '');
  assert.equal(noticePage({ link: 'javascript:alert(1)' }), '');
  assert.equal(noticePage({ link: '#/coaching?x=1' }), '');
  assert.equal(noticePage({}), '');
  assert.equal(noticePage(null), '');
});
