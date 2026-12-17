import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLEAR_AFTER_START_MS, KEEP_READ_MS, NO_NOTICES,
  dayOf, foldOf, gameIdOf, invitedGameIds, noticeList, noticesToClear, unreadOfFold,
  type AnyNotice, type GamesById,
} from '../src/notices/notices-model.ts';

// Saturday 15 May 2026, half past one, on the phone's own clock.
const at = (s: string) => new Date(s).getTime();
const now = at('2026-05-15T13:30:00');
const me = 'me';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const game = (id: string, more: object = {}) => ({
  id, date: '2026-05-16', time: '10:40', location: 'Chinggis Khaan Golf Course', groupSize: 4,
  groups: [[{ id: 'a' }, { id: 'b' }, { id: 'c' }]], ...more,
});
const about = (gameId: string, gameDate = '2026-05-16', gameTime = '09:20', gameLocation = 'Sky Resort Golf Club') => ({ gameId, gameDate, gameTime, gameLocation });
const list = (notices: (AnyNotice | null | undefined)[], games: GamesById = {}, memberId = me, when = now) => noticeList(notices, { games, memberId, now: when });
const rowsOf = (l: ReturnType<typeof list>) => l.days.flatMap(d => d.rows);

// ---- The screen as the design draws it ----

const DESIGN: AnyNotice[] = [
  { id: 'i1', type: 'invite', from: 'Ганзориг', ...about('g_inv', '2026-05-16', '10:40', 'Chinggis Khaan Golf Course'), createdAt: at('2026-05-15T10:05:00') },
  { id: 't1', type: 'tn_tee', title: 'Хаврын цом 2027 — Tee time өөрчлөгдлөө', body: 'R2 · 09:10 → 09:20 · 1-р нүх · Флайт 3', tnId: 'tn_1_abcd', gameId: 'tn:tn_1_abcd:tee:2', gameDate: '2026-05-16', gameTime: '09:20', createdAt: at('2026-05-15T09:12:00') },
  { id: 'm1', type: 'mcup', title: 'Match №3 — ALTAI 2&1', body: 'Ганзориг / Энхбат vs Номин / Мөнхбат', tnId: 'tn_2_efgh', gameId: 'tn:tn_2_efgh', createdAt: at('2026-05-15T08:47:00') },
  { id: 'j1', type: 'player_joined', from: 'Билгүүн', ...about('g_sky'), createdAt: at('2026-05-15T07:30:00'), readAt: 5 },
  { id: 'j2', type: 'player_joined', from: 'Тэмүүлэн', ...about('g_sky'), createdAt: at('2026-05-15T07:20:00'), readAt: 5 },
  { id: 'j3', type: 'player_left', from: 'Сараа', ...about('g_sky'), createdAt: at('2026-05-15T07:25:00'), readAt: 5 },
  { id: 'u1', type: 'game_updated', from: 'Энхбат', changes: 'Тоглогч: 3 → 4', ...about('g_wed', '2026-05-19', '14:00', 'Sky Resort'), createdAt: at('2026-05-15T07:05:00'), readAt: 5 },
  { id: 's1', type: 'tn_sched', title: 'Хаврын цом 2027: R2-ийн хуваарь зарлагдлаа', body: '12 флайт · 08:00–09:50', tnId: 'tn_1_abcd', gameId: 'tn:tn_1_abcd:sched:2', gameDate: '2026-05-16', gameTime: '08:00', createdAt: at('2026-05-14T19:40:00'), readAt: 5 },
  { id: 'c1', type: 'tn_sched', kind: 'coach', title: 'Хичээлийн сануулга', body: '5-р сарын 15, 11:00 · дасгалжуулагч Бат', link: '#/coaching', createdAt: at('2026-05-14T18:00:00'), readAt: 5 },
  { id: 'n1', type: 'new_game', from: 'Энхбат', ...about('g_fri', '2026-05-21', '08:30'), createdAt: at('2026-05-14T16:22:00'), readAt: 5 },
  { id: 'd1', type: 'game_deleted', from: 'Болд', ...about('g_mon', '2026-05-18', '15:00', 'Chinggis Khaan Golf Course'), createdAt: at('2026-05-14T13:15:00'), readAt: 5 },
  { id: 'l1', type: 'player_left', from: 'Номин', ...about('g_wed', '2026-05-19', '14:00'), createdAt: at('2026-05-14T09:48:00'), readAt: 5 },
];
const DESIGN_GAMES: GamesById = { g_inv: game('g_inv') };

test('the screen: the invitation on top, then today and yesterday, the newest first', () => {
  const l = list(DESIGN, DESIGN_GAMES);
  assert.deepEqual(l.invites.map(c => c.gameId), ['g_inv']);
  assert.deepEqual(l.days.map(d => d.day), ['2026-05-15', '2026-05-14']);
  assert.deepEqual(l.days[0].rows.map(r => [r.kind, r.clock, r.unread, r.more]), [
    ['words', '09:12', true, 0],
    ['words', '08:47', true, 0],
    ['joined', '07:30', false, 2],
    ['changed', '07:05', false, 0],
  ]);
  assert.deepEqual(l.days[1].rows.map(r => [r.kind, r.clock]), [
    ['words', '19:40'], ['words', '18:00'], ['new_game', '16:22'], ['cancelled', '13:15'], ['left', '09:48'],
  ]);
  // The number on the Account tab: the invitation and the two rows with a dot.
  assert.equal(l.unread, 3);
  assert.deepEqual(l.unreadIds.slice().sort(), ['i1', 'm1', 't1']);
});

test('the invitation: who asked and when, and the game as it stands now', () => {
  const [card] = list(DESIGN, DESIGN_GAMES).invites;
  assert.deepEqual(card, {
    gameId: 'g_inv', fold: 'g:g_inv', ids: ['i1'], name: 'Ганзориг',
    at: at('2026-05-15T10:05:00'), day: '2026-05-15', clock: '10:05', unread: true,
    date: '2026-05-16', time: '10:40', place: 'Chinggis Khaan Golf Course',
    taken: 3, slots: 4, joinStep: 'press',
  });
});

test('a row says what its leading notice carries, and nothing it does not', () => {
  const rows = rowsOf(list(DESIGN, DESIGN_GAMES));
  const row = (id: string) => rows.find(r => r.ids[0] === id)!;
  assert.deepEqual(
    { ...row('j1') },
    {
      key: '2026-05-15|g:g_sky', fold: 'g:g_sky', ids: ['j1', 'j2', 'j3'], kind: 'joined', name: 'Билгүүн',
      title: '', body: '', changes: '', date: '2026-05-16', time: '09:20', place: 'Sky Resort Golf Club',
      at: at('2026-05-15T07:30:00'), clock: '07:30', unread: false, more: 2, target: { to: 'game', id: 'g_sky' },
    },
  );
  assert.equal(row('u1').changes, 'Тоглогч: 3 → 4');
  assert.equal(row('t1').title, 'Хаврын цом 2027 — Tee time өөрчлөгдлөө');
  assert.equal(row('t1').body, 'R2 · 09:10 → 09:20 · 1-р нүх · Флайт 3');
  // Only a changed game says what changed; only a worded notice has words of its own.
  assert.equal(row('n1').changes, '');
  assert.equal(row('n1').title, '');
});

// ---- Where a row leads ----

test('a row leads to its game, its tournament, coaching or a coach\'s own desk in the app, to a page on the web, or nowhere', () => {
  const rows = rowsOf(list(DESIGN, DESIGN_GAMES));
  const target = (id: string) => rows.find(r => r.ids.includes(id))!.target;
  assert.deepEqual(target('j1'), { to: 'game', id: 'g_sky' });
  assert.deepEqual(target('n1'), { to: 'game', id: 'g_fri' });
  assert.deepEqual(target('t1'), { to: 'tournament', id: 'tn_1_abcd' });
  assert.deepEqual(target('m1'), { to: 'tournament', id: 'tn_2_efgh' });
  assert.deepEqual(target('c1'), { to: 'coaching' });
  // A cancelled game has no page left.
  assert.equal(target('d1'), null);
});

test('a link is taken only when it is a page of the app, an id only when it can be one', () => {
  const words = (more: object) => rowsOf(list([{ id: 'w', type: 'tn_sched', title: 'T', createdAt: now - 1, ...more }]))[0].target;
  assert.equal(words({ link: 'https://example.com' }), null);
  assert.equal(words({ link: 'javascript:alert(1)' }), null);
  assert.equal(words({ link: '#/coaching?x=1' }), null);
  assert.equal(words({ tnId: '../admin' }), null);
  assert.equal(words({ tnId: 'a/b' }), null);
  assert.equal(words({ tnId: 42 }), null);
  assert.deepEqual(words({ tnId: 'tn_1_ab', link: '#/coaching' }), { to: 'tournament', id: 'tn_1_ab' });
  // Coaching's first page and a coach's own desk are the app's own, each to the letter; what else lies under
  // coaching, and any other page, is V1's.
  assert.deepEqual(words({ link: '#/coaching' }), { to: 'coaching' });
  assert.deepEqual(words({ link: '#/coaching/me' }), { to: 'desk' });
  assert.deepEqual(words({ link: '#/coaching/me/' }), { to: 'web', path: '/coaching/me/' });
  assert.deepEqual(words({ link: '#/coaching/Me' }), { to: 'web', path: '/coaching/Me' });
  assert.deepEqual(words({ link: '#/coaching/mex' }), { to: 'web', path: '/coaching/mex' });
  assert.deepEqual(words({ link: '#/coaching/c/u_1_ab' }), { to: 'web', path: '/coaching/c/u_1_ab' });
  assert.deepEqual(words({ link: '#/coaching/' }), { to: 'web', path: '/coaching/' });
  assert.deepEqual(words({ link: '#/Coaching' }), { to: 'web', path: '/Coaching' });
  assert.deepEqual(words({ link: '#/coachingx' }), { to: 'web', path: '/coachingx' });
  assert.deepEqual(words({ link: '#/stats' }), { to: 'web', path: '/stats' });
  assert.equal(words({ link: ' #/coaching' }), null);
  // A tournament's id is held to the rule a game's is.
  for (const bad of ['a.b', 'a#b', '__proto__', 'constructor', 'x'.repeat(81), '']) {
    assert.equal(words({ tnId: bad }), null, JSON.stringify(bad));
  }
  // A game's id that could address another place is no game's id.
  const plain = (gameId: unknown) => rowsOf(list([{ id: 'p', type: 'new_game', gameId, createdAt: now - 1 }]))[0].target;
  assert.deepEqual(plain('g_1_ab'), { to: 'game', id: 'g_1_ab' });
  for (const bad of ['a/b', '../x', 'a.b', 'a#b', 'a$b', 'a[b]', ' ', '', 'x'.repeat(81), '__proto__', 'constructor', 'toString', 42, null, {}]) {
    assert.equal(plain(bad), null, JSON.stringify(bad));
  }
});

test('the game a notice is about: a game\'s id, never a tournament\'s round', () => {
  assert.equal(gameIdOf({ id: 'a', gameId: 'g_1_ab' }), 'g_1_ab');
  assert.equal(gameIdOf({ id: 'a', gameId: ' g_1_ab ' }), 'g_1_ab');
  assert.equal(gameIdOf({ id: 'a', gameId: 'tn:tn_1_ab:tee:2' }), null);
  assert.equal(gameIdOf({ id: 'a' }), null);
});

// ---- Kinds ----

test('a kind the app does not know is shown for what it is, never guessed at', () => {
  const [other, worded] = rowsOf(list([
    { id: 'o', type: 'something_new', ...about('g_x'), createdAt: now - 2 },
    { id: 'w', type: 'something_else', title: 'Шинэ мэдээ', body: 'Дэлгэрэнгүй', createdAt: now - 1 },
  ])).sort((a, b) => a.at - b.at);
  assert.equal(other.kind, 'other');
  assert.deepEqual(other.target, { to: 'game', id: 'g_x' });
  assert.equal(worded.kind, 'words');
  assert.equal(worded.title, 'Шинэ мэдээ');
  assert.equal(worded.target, null);
  // A tournament's notice that lost its title is still a worded one, with none.
  assert.equal(rowsOf(list([{ id: 't', type: 'mcup', createdAt: now - 1 }]))[0].kind, 'words');
  assert.equal(rowsOf(list([{ id: 't', createdAt: now - 1 }]))[0].kind, 'other');
});

// ---- One row a game, a day at a time ----

test('one game on one day is one row, led as V1 leads it; on two days, two rows', () => {
  const g = about('g_1');
  const l = list([
    { id: 'a', type: 'player_joined', from: 'A', ...g, createdAt: at('2026-05-15T12:00:00') },
    { id: 'b', type: 'new_game', from: 'B', ...g, createdAt: at('2026-05-15T08:00:00') },
    { id: 'c', type: 'game_updated', ...g, createdAt: at('2026-05-15T11:00:00') },
    { id: 'd', type: 'player_left', from: 'D', ...g, createdAt: at('2026-05-14T22:00:00') },
    { id: 'e', type: 'player_joined', from: 'E', ...g, createdAt: at('2026-05-14T23:59:00') },
  ]);
  assert.deepEqual(l.days.map(d => d.day), ['2026-05-15', '2026-05-14']);
  const [today] = l.days[0].rows;
  // A new game leads, though it is the oldest of the day; its hour is the one shown.
  assert.deepEqual(today.ids, ['b', 'c', 'a']);
  assert.equal(today.kind, 'new_game');
  assert.equal(today.clock, '08:00');
  assert.equal(today.more, 2);
  const [yesterday] = l.days[1].rows;
  assert.deepEqual(yesterday.ids, ['e', 'd']);
  assert.equal(yesterday.kind, 'joined');
  assert.notEqual(today.key, yesterday.key);
  assert.equal(today.fold, yesterday.fold);
});

test('a row is unread while any notice in it is; reading does not move it or change what it says', () => {
  const g = about('g_1');
  const notices = [
    { id: 'a', type: 'new_game', from: 'B', ...g, createdAt: at('2026-05-15T08:00:00'), readAt: 9 },
    { id: 'b', type: 'player_joined', from: 'A', ...g, createdAt: at('2026-05-15T12:00:00') },
  ];
  const before = rowsOf(list(notices))[0];
  assert.equal(before.unread, true);
  const after = rowsOf(list(notices.map(n => ({ ...n, readAt: 9 }))))[0];
  assert.equal(after.unread, false);
  assert.deepEqual({ ...after, unread: true }, before);
});

test('notices that name no game are each a row; a tournament\'s fold by tournament and round', () => {
  const l = list([
    { id: 'c1', type: 'tn_sched', kind: 'coach', title: 'Хичээлийн сануулга', createdAt: now - 3 },
    { id: 'c2', type: 'tn_sched', kind: 'coach', title: 'Хичээлийн сануулга', createdAt: now - 2 },
    { id: 'm1', type: 'mcup', title: 'Match №3', gameId: 'tn:t1', tnId: 't1', createdAt: now - 5 },
    { id: 'm2', type: 'mcup', title: 'Match №4', gameId: 'tn:t1', tnId: 't1', createdAt: now - 4 },
  ]);
  assert.deepEqual(rowsOf(l).map(r => r.ids), [['c2'], ['c1'], ['m2', 'm1']]);
  assert.equal(rowsOf(l)[2].title, 'Match №4');
  assert.equal(l.unread, 3);
});

test('a notice nobody can date comes last, under no day', () => {
  const l = list([
    { id: 'x', type: 'new_game', ...about('g_1') },
    { id: 'y', type: 'new_game', ...about('g_2'), createdAt: 'yesterday' },
    { id: 'z', type: 'new_game', ...about('g_3'), createdAt: at('2026-05-10T10:00:00') },
    // V1's own id carries the moment it was made: that serves a record that lost its date.
    { id: `n_${at('2026-05-12T09:30:00')}_ab12`, type: 'new_game', ...about('g_4') },
  ]);
  assert.deepEqual(l.days.map(d => d.day), ['2026-05-12', '2026-05-10', '']);
  assert.equal(l.days[0].rows[0].clock, '09:30');
  assert.deepEqual(l.days[2].rows.map(r => [r.ids[0], r.at, r.clock]), [['x', 0, ''], ['y', 0, '']]);
});

// ---- What is left out ----

test('a notice about a game that has started is left out, as V1 leaves it', () => {
  const l = list([
    { id: 'a', type: 'new_game', ...about('g_1', '2026-05-15', '13:29'), createdAt: now - 5 },
    { id: 'b', type: 'new_game', ...about('g_2', '2026-05-15', '13:30'), createdAt: now - 4 },   // starts this minute
    { id: 'c', type: 'tn_tee', title: 'T', gameId: 'tn:t:tee:1', gameDate: '2026-05-15', gameTime: '09:00', createdAt: now - 3 },
    { id: 'd', type: 'new_game', ...about('g_3', 'soon', '10:00'), createdAt: now - 2 },         // a date nobody can read: stays
  ]);
  assert.deepEqual(rowsOf(l).map(r => r.ids[0]), ['d', 'b']);
  assert.equal(l.unread, 2);
  assert.equal(list([{ id: 'b', type: 'new_game', ...about('g_2', '2026-05-15', '13:30') }], {}, me, now + 1).days.length, 0);
});

test('a record that is not a notice is read past', () => {
  const junk = [null, undefined, 'abc', 42, {}, { id: '' }, { id: 7 }, { type: 'invite' }] as unknown as AnyNotice[];
  assert.deepEqual(list(junk), NO_NOTICES);
  assert.deepEqual(list([...junk, { id: 'ok', type: 'new_game', createdAt: now - 1 }]).days[0].rows.map(r => r.ids[0]), ['ok']);
  assert.deepEqual(noticeList(null, { games: {}, memberId: me, now }), NO_NOTICES);
  assert.deepEqual(noticesToClear(junk, { games: {}, memberId: me, now }), []);
  assert.deepEqual(invitedGameIds(junk, now), []);
});

test('a name is plain text, whatever was written there', () => {
  const name = (from: unknown) => rowsOf(list([{ id: 'a', type: 'player_joined', from, createdAt: now - 1 }]))[0].name;
  assert.equal(name('  Билгүүн '), 'Билгүүн');
  // V1 saves a name made safe for a web page; on a phone it is plain text again.
  assert.equal(name('Tom &amp; O&#39;Neil'), "Tom & O'Neil");
  assert.equal(name({ evil: true }), '');
  assert.equal(name(42), '');
  assert.equal(name(undefined), '');
});

// ---- Invitations ----

const invite = (id: string, gameId: unknown, more: object = {}): AnyNotice => ({
  id, type: 'invite', from: 'Ганзориг', gameId, gameDate: '2026-05-16', gameTime: '10:40', gameLocation: 'CK', createdAt: at('2026-05-15T10:05:00'), ...more,
});

test('an invitation waits for an answer while its game is still to start and the member is not in it', () => {
  const l = list([invite('i', 'g_1')], { g_1: game('g_1') });
  assert.equal(l.invites.length, 1);
  assert.equal(l.days.length, 0);
  assert.equal(l.unread, 1);
});

test('an invitation whose game is not read yet is not shown, and not counted', () => {
  const l = list([invite('i', 'g_1')], {});
  assert.deepEqual(l, NO_NOTICES);
});

test('nothing left to answer: the member is in the game, or the game is gone', () => {
  const inFlight = game('g_1', { groups: [[{ id: 'a' }, { id: me }]] });
  const onWait = game('g_1', { waitingList: [{ id: me }] });
  assert.deepEqual(list([invite('i', 'g_1')], { g_1: inFlight }), NO_NOTICES);
  assert.deepEqual(list([invite('i', 'g_1')], { g_1: onWait }), NO_NOTICES);
  assert.deepEqual(list([invite('i', 'g_1')], { g_1: null }), NO_NOTICES);
  // The organiser who does not play in it can still be asked in.
  assert.equal(list([invite('i', 'g_1')], { g_1: game('g_1', { createdBy: me }) }).invites.length, 1);
});

test('too late to answer here: a plain row that still opens the game', () => {
  // The game was moved to this morning after the invitation was sent: it has started.
  const moved = game('g_1', { date: '2026-05-15', time: '09:00' });
  const finished = game('g_1', { finishedAt: 5 });
  const undated = game('g_1', { date: 'soon' });
  for (const g of [moved, finished, undated]) {
    const l = list([invite('i', 'g_1')], { g_1: g });
    assert.equal(l.invites.length, 0);
    assert.deepEqual(rowsOf(l).map(r => [r.kind, r.name, r.target]), [['invite', 'Ганзориг', { to: 'game', id: 'g_1' }]]);
  }
  // The minute it starts.
  const startsNow = game('g_1', { date: '2026-05-15', time: '13:30' });
  assert.equal(list([invite('i', 'g_1', { gameDate: '2026-05-17' })], { g_1: startsNow }).invites.length, 0);
  assert.equal(list([invite('i', 'g_1', { gameDate: '2026-05-17' })], { g_1: startsNow }, me, now - 1).invites.length, 1);
});

test('an invitation to nothing the app can open is a plain row that leads nowhere', () => {
  for (const bad of ['a/b', '__proto__', 'constructor', 42, undefined]) {
    const l = list([invite('i', bad)], {});
    assert.equal(l.invites.length, 0, String(bad));
    assert.deepEqual(rowsOf(l).map(r => [r.kind, r.target]), [['invite', null]], String(bad));
  }
});

test('asked twice to one game: one card, the latest to ask, and both invitations to remove', () => {
  const l = list([
    invite('i1', 'g_1', { from: 'Ганзориг', createdAt: at('2026-05-14T10:00:00'), readAt: 9 }),
    invite('i2', 'g_1', { from: 'Тэмүүлэн', createdAt: at('2026-05-15T11:00:00') }),
    { id: 'j', type: 'player_joined', from: 'Болд', ...about('g_1'), createdAt: at('2026-05-15T12:00:00'), readAt: 9 },
  ], { g_1: game('g_1') });
  assert.equal(l.invites.length, 1);
  const [card] = l.invites;
  assert.deepEqual(card.ids, ['i2', 'i1']);
  assert.equal(card.name, 'Тэмүүлэн');
  assert.equal(card.clock, '11:00');
  assert.equal(card.unread, true);
  // Whoever joined it meanwhile is a row of its own, under the card.
  assert.deepEqual(rowsOf(l).map(r => r.ids), [['j']]);
  assert.equal(l.unread, 1);
  assert.deepEqual(l.unreadIds, ['i2']);
});

test('the card shows the game as it stands: moved, fuller, a booked tee time', () => {
  const g = game('g_1', { date: '2026-05-18', time: '07:10', location: 'Mt Bogd Golf Club', bookingId: 77, groups: [[{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }], [{ id: 'e' }]] });
  const [card] = list([invite('i', 'g_1')], { g_1: g }).invites;
  assert.deepEqual([card.date, card.time, card.place], ['2026-05-18', '07:10', 'Mt Bogd Golf Club']);
  assert.deepEqual([card.taken, card.slots], [5, 8]);
  // A booked tee time shows what the seat costs first.
  assert.equal(card.joinStep, 'pay');
  // One the club has cancelled has no seat to pay for: the game is joined on its page.
  const [gone] = list([invite('i', 'g_1')], { g_1: { ...g, bookingCancelled: true } }).invites;
  assert.equal(gone.joinStep, 'press');
});

test('several invitations: the soonest game first', () => {
  const l = list([
    invite('i1', 'g_late', { createdAt: at('2026-05-15T12:00:00') }),
    invite('i2', 'g_soon', { createdAt: at('2026-05-15T08:00:00') }),
    invite('i3', 'g_same', { createdAt: at('2026-05-15T09:00:00') }),
  ], {
    g_late: game('g_late', { date: '2026-05-17', time: '08:00' }),
    g_soon: game('g_soon', { date: '2026-05-16', time: '06:30' }),
    g_same: game('g_same', { date: '2026-05-17', time: '08:00' }),
  });
  assert.deepEqual(l.invites.map(c => c.gameId), ['g_soon', 'g_late', 'g_same']);
});

test('the games to read: those of invitations that have not had their time, each once, in order', () => {
  const ids = invitedGameIds([
    invite('i1', 'g_b'), invite('i2', 'g_a'), invite('i3', 'g_b'),
    invite('i4', 'g_old', { gameDate: '2026-05-14' }),            // started yesterday
    invite('i5', 'a/b'), invite('i6', '__proto__'),
    { id: 'n', type: 'new_game', ...about('g_c') },
  ], now);
  assert.deepEqual(ids, ['g_a', 'g_b']);
});

// ---- Reading ----

test('reading a row reads every notice about its game, on whatever day it came', () => {
  const g = about('g_1');
  const notices = [
    invite('i', 'g_1'),
    { id: 'a', type: 'player_joined', ...g, createdAt: at('2026-05-15T12:00:00') },
    { id: 'b', type: 'player_left', ...g, createdAt: at('2026-05-13T12:00:00') },
    { id: 'c', type: 'new_game', ...g, createdAt: at('2026-05-12T12:00:00'), readAt: 9 },
    { id: 'x', type: 'new_game', ...about('g_2'), createdAt: at('2026-05-15T12:00:00') },
    { id: 'y', type: 'tn_sched', kind: 'coach', title: 'T', createdAt: at('2026-05-15T12:00:00') },
  ];
  assert.deepEqual(unreadOfFold(notices, 'g:g_1'), ['i', 'a', 'b']);
  assert.deepEqual(unreadOfFold(notices, foldOf(notices[5])), ['y']);
  assert.deepEqual(unreadOfFold(notices, 'g:none'), []);
  assert.deepEqual(unreadOfFold(null, 'g:g_1'), []);
});

test('a fold is a game, a tournament\'s round, or the one notice — never mixed up', () => {
  assert.equal(foldOf({ id: 'a', gameId: 'g_1' }), 'g:g_1');
  assert.equal(foldOf({ id: 'a', gameId: 'tn:t1:tee:2' }), 'g:tn:t1:tee:2');
  assert.equal(foldOf({ id: 'a' }), 'n:a');
  assert.equal(foldOf({ id: 'a', gameId: '' }), 'n:a');
  // A notice whose id is another's game is still not that game's.
  assert.notEqual(foldOf({ id: 'g_1' }), foldOf({ id: 'a', gameId: 'g_1' }));
  // A game is named as the card names it, so reading the card reads its invitations.
  const padded = { id: 'i', type: 'invite', gameId: ' g_1 ', createdAt: now - HOUR };
  assert.equal(foldOf(padded), 'g:g_1');
  const [card] = list([padded], { g_1: game('g_1') }).invites;
  assert.equal(card.fold, foldOf(padded));
  assert.deepEqual(unreadOfFold([padded], card.fold), ['i']);
  assert.equal(foldOf({ id: 'a', gameId: 7 }), 'g:7');
  assert.equal(foldOf({ id: 'a', gameId: '   ' }), 'n:a');
  assert.equal(foldOf({ id: 'a', gameId: {} }), 'n:a');
});

test('«read» is a moment the database wrote; anything else is unread', () => {
  const unread = (readAt: unknown) => rowsOf(list([{ id: 'a', type: 'new_game', createdAt: now - 1, readAt }]))[0].unread;
  assert.equal(unread(1778823000000), false);
  for (const v of [undefined, null, 0, -1, NaN, true, 'yes', {}]) assert.equal(unread(v), true, String(v));
});

// ---- Clearing away ----

const clear = (notices: AnyNotice[], games: GamesById = {}, when = now, memberId = me) => noticesToClear(notices, { games, memberId, now: when });

test('a notice about a game is removed a day after the game started, read or not', () => {
  const started = (hoursAgo: number, more: object = {}): AnyNotice => {
    const d = new Date(now - hoursAgo * HOUR);
    const p = (n: number) => String(n).padStart(2, '0');
    return { id: `s${hoursAgo}`, type: 'new_game', gameId: 'g_1', gameDate: dayOf(d.getTime()), gameTime: `${p(d.getHours())}:${p(d.getMinutes())}`, ...more };
  };
  assert.deepEqual(clear([started(25), started(24.5), started(23), started(1), started(-5)]), ['s25', 's24.5']);
  assert.deepEqual(clear([started(25, { readAt: now - 1 })]), ['s25']);
  assert.equal(CLEAR_AFTER_START_MS, DAY);
});

test('a read notice that names no start is removed a week after it was read; an unread one never', () => {
  const n = (id: string, more: object): AnyNotice => ({ id, type: 'mcup', title: 'Match', gameId: 'tn:t1', ...more });
  assert.deepEqual(clear([
    n('a', { readAt: now - KEEP_READ_MS - 1 }),
    n('b', { readAt: now - KEEP_READ_MS }),
    n('c', { readAt: now - 6 * DAY }),
    n('d', { createdAt: now - 400 * DAY }),                       // never read: stays, however old
    n('e', { readAt: now + 5 * DAY }),                            // read «in the future»: a clock was wrong, nothing is removed
    n('f', { gameDate: 'soon', gameTime: '10:00', readAt: now - 8 * DAY }),   // a date nobody can read names no start
    n('g', { gameDate: 'soon', gameTime: '10:00' }),
  ]), ['a', 'f']);
  assert.equal(KEEP_READ_MS, 7 * DAY);
});

test('an invitation with nothing left to answer is removed; one still open, or not known yet, is not', () => {
  const games: GamesById = {
    g_in: game('g_in', { groups: [[{ id: me }]] }),
    g_wait: game('g_wait', { waitingList: [{ id: me }] }),
    g_gone: null,
    g_open: game('g_open'),
    g_mine: game('g_mine', { createdBy: me }),
  };
  const notices = [
    invite('i_in', 'g_in'), invite('i_wait', 'g_wait'), invite('i_gone', 'g_gone'),
    invite('i_open', 'g_open'), invite('i_mine', 'g_mine'), invite('i_unknown', 'g_unknown'), invite('i_bad', 'a/b'),
    // Only an invitation is answered by joining: what else the game sent stays.
    { id: 'j', type: 'player_joined', ...about('g_in') },
  ];
  assert.deepEqual(clear(notices, games), ['i_in', 'i_wait', 'i_gone']);
  // With nobody signed in, nobody is «in» a game.
  assert.deepEqual(clear(notices, games, now, ''), ['i_gone']);
});

test('nothing is removed early by a phone whose clock is wrong: the time given decides', () => {
  const n: AnyNotice = { id: 'a', type: 'new_game', ...about('g_1', '2026-05-16', '09:20') };
  // The phone believes it is next week; the database's clock says the game is tomorrow.
  assert.deepEqual(clear([n], {}, now), []);
  assert.deepEqual(clear([n], {}, now + 7 * DAY), ['a']);
});

test('the phone\'s own day', () => {
  assert.equal(dayOf(at('2026-05-15T00:00:00')), '2026-05-15');
  assert.equal(dayOf(at('2026-05-15T23:59:59')), '2026-05-15');
  assert.equal(dayOf(at('2026-12-07T08:00:00')), '2026-12-07');
});
