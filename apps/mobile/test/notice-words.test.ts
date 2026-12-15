import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLang, t } from '../src/i18n/index.ts';
import { inviteSaid, inviteWords, noticeSaid, noticeWords } from '../src/notices/notice-words.ts';
import { noticeList, type AnyNotice } from '../src/notices/notices-model.ts';

const at = (s: string) => new Date(s).getTime();
const now = at('2026-05-15T13:30:00');
const about = (gameId: string, gameDate: string, gameTime: string, gameLocation: string) => ({ gameId, gameDate, gameTime, gameLocation });

/** The one row a notice makes. */
const rowOf = (n: AnyNotice) => noticeList([{ createdAt: at('2026-05-15T09:12:00'), ...n }], { games: {}, memberId: 'me', now }).days[0].rows[0];
const words = (n: AnyNotice, lang: 'mn' | 'en' = 'mn') => noticeWords(rowOf(n), t, lang);

test('a game\'s notices, worded as the design writes them', () => {
  assert.deepEqual(words({ id: 'a', type: 'player_joined', from: 'Билгүүн', ...about('g_1', '2026-05-17', '09:20', 'Sky Resort Golf Club') }),
    { title: 'Билгүүн тоглолтод нэгдлээ', sub: 'Ня 5/17 · 09:20 · Sky Resort Golf Club' });
  assert.deepEqual(words({ id: 'a', type: 'player_left', from: 'Номин', ...about('g_1', '2026-05-20', '14:00', 'Sky Resort Golf Club') }),
    { title: 'Номин тоглолтоос гарлаа', sub: 'Лх 5/20 · 14:00 · Sky Resort Golf Club' });
  assert.deepEqual(words({ id: 'a', type: 'game_updated', from: 'Энхбат', changes: 'Тоглогч: 3 → 4', ...about('g_1', '2026-05-20', '14:00', 'Sky Resort') }),
    { title: 'Тоглолт засагдлаа', sub: 'Тоглогч: 3 → 4 · Лх 5/20 · 14:00 · Sky Resort' });
  assert.deepEqual(words({ id: 'a', type: 'new_game', from: 'Энхбат', ...about('g_1', '2026-05-22', '08:30', 'Sky Resort Golf Club') }),
    { title: 'Шинэ тоглолт үүслээ', sub: 'Энхбат · Ба 5/22 · 08:30 · Sky Resort Golf Club' });
  assert.deepEqual(words({ id: 'a', type: 'game_deleted', from: 'Болд', ...about('g_1', '2026-05-19', '15:00', 'Chinggis Khaan Golf Course') }),
    { title: 'Тоглолт цуцлагдлаа', sub: 'Мя 5/19 · 15:00 · Chinggis Khaan Golf Course' });
  // An invitation that is past answering here is a row like the others.
  assert.deepEqual(words({ id: 'a', type: 'invite', from: 'Ганзориг', gameId: 'a/b', gameDate: '2026-05-17', gameTime: '10:40', gameLocation: 'Chinggis Khaan Golf Course' }),
    { title: 'Таныг тоглолтод урьсан байна', sub: 'Ганзориг · Ня 5/17 · 10:40 · Chinggis Khaan Golf Course' });
});

test('a tournament\'s notice and a lesson\'s are shown as they were sent', () => {
  assert.deepEqual(words({ id: 'a', type: 'tn_tee', title: 'Хаврын цом 2027 — Tee time өөрчлөгдлөө', body: 'R2 · 09:10 → 09:20 · 1-р нүх · Флайт 3', tnId: 'tn_1_ab' }),
    { title: 'Хаврын цом 2027 — Tee time өөрчлөгдлөө', sub: 'R2 · 09:10 → 09:20 · 1-р нүх · Флайт 3' });
  assert.deepEqual(words({ id: 'a', type: 'tn_sched', kind: 'coach', title: 'Хичээлийн сануулга', body: '5-р сарын 15, 11:00 · дасгалжуулагч Бат', link: '#/coaching' }, 'en'),
    { title: 'Хичээлийн сануулга', sub: '5-р сарын 15, 11:00 · дасгалжуулагч Бат' });
  // One that lost its title is still a notice.
  assert.deepEqual(words({ id: 'a', type: 'mcup' }), { title: 'Мэдэгдэл', sub: '' });
});

test('what a notice does not carry is left out, not written as a gap', () => {
  assert.deepEqual(words({ id: 'a', type: 'player_joined', gameId: 'g_1' }), { title: 'Тоглогч тоглолтод нэгдлээ', sub: '' });
  assert.deepEqual(words({ id: 'a', type: 'player_left', from: 42, gameId: 'g_1', gameTime: '09:20' }), { title: 'Тоглогч тоглолтоос гарлаа', sub: '09:20' });
  assert.deepEqual(words({ id: 'a', type: 'new_game', gameId: 'g_1', gameDate: '2026-05-17' }), { title: 'Шинэ тоглолт үүслээ', sub: 'Ня 5/17' });
  assert.deepEqual(words({ id: 'a', type: 'game_updated', gameId: 'g_1' }), { title: 'Тоглолт засагдлаа', sub: '' });
  // A date nobody can read is shown as it is, never as «Invalid Date».
  assert.equal(words({ id: 'a', type: 'new_game', gameId: 'g_1', gameDate: 'soon', gameTime: '10:00' }).sub, 'soon · 10:00');
  // A kind the app does not know.
  assert.deepEqual(words({ id: 'a', type: 'something_new', ...about('g_1', '2026-05-17', '09:20', 'Sky Resort') }), { title: 'Мэдэгдэл', sub: 'Ня 5/17 · 09:20 · Sky Resort' });
});

test('a name is put in as it is, whatever signs it holds', () => {
  assert.equal(words({ id: 'a', type: 'player_joined', from: '$& $1 {name}' }).title, '$& $1 {name} тоглолтод нэгдлээ');
  assert.equal(words({ id: 'a', type: 'player_joined', from: '<b>Болд</b>' }).title, '<b>Болд</b> тоглолтод нэгдлээ');
});

test('in English the app\'s own words change; what was sent stays as sent', () => {
  setLang('en');
  try {
    assert.deepEqual(words({ id: 'a', type: 'player_joined', from: 'Билгүүн', ...about('g_1', '2026-05-17', '09:20', 'Sky Resort Golf Club') }, 'en'),
      { title: 'Билгүүн joined the game', sub: 'Sun 5/17 · 09:20 · Sky Resort Golf Club' });
    assert.equal(words({ id: 'a', type: 'player_left' }, 'en').title, 'A player left the game');
    assert.equal(words({ id: 'a', type: 'invite', gameId: 'a/b' }, 'en').title, 'You\'ve been invited to a game');
    assert.equal(words({ id: 'a', type: 'new_game' }, 'en').title, 'New game created');
    assert.equal(words({ id: 'a', type: 'game_deleted' }, 'en').title, 'Game cancelled');
    // What the organiser's page wrote is Mongolian, and is not guessed into English.
    assert.deepEqual(words({ id: 'a', type: 'game_updated', changes: 'Цаг: 14:00 → 15:00', ...about('g_1', '2026-05-20', '15:00', 'Sky Resort') }, 'en'),
      { title: 'Game updated', sub: 'Цаг: 14:00 → 15:00 · Wed 5/20 · 15:00 · Sky Resort' });
    assert.equal(words({ id: 'a', type: 'something_new' }, 'en').title, 'Notifications');
  } finally {
    setLang('mn');
  }
});

test('a row as a screen reader says it: unread first, how many more, the hour last', () => {
  const g = about('g_1', '2026-05-17', '09:20', 'Sky Resort Golf Club');
  const l = noticeList([
    { id: 'a', type: 'player_joined', from: 'Билгүүн', ...g, createdAt: at('2026-05-15T07:30:00') },
    { id: 'b', type: 'player_joined', from: 'Тэмүүлэн', ...g, createdAt: at('2026-05-15T07:20:00'), readAt: 9 },
    { id: 'c', type: 'player_left', from: 'Сараа', ...g, createdAt: at('2026-05-15T07:25:00'), readAt: 9 },
  ], { games: {}, memberId: 'me', now });
  assert.equal(noticeSaid(l.days[0].rows[0], t, 'mn'), 'Уншаагүй, Билгүүн тоглолтод нэгдлээ, өөр 2 мэдэгдэлтэй, Ня 5/17 · 09:20 · Sky Resort Golf Club, 07:30');
  const read = noticeList([{ id: 'a', type: 'game_deleted', ...g, createdAt: at('2026-05-15T07:30:00'), readAt: 9 }], { games: {}, memberId: 'me', now });
  assert.equal(noticeSaid(read.days[0].rows[0], t, 'mn'), 'Тоглолт цуцлагдлаа, Ня 5/17 · 09:20 · Sky Resort Golf Club, 07:30');
});

test('an invitation\'s two lines, each in two parts: who and when, then where and how full', () => {
  const game = { id: 'g_inv', date: '2026-05-17', time: '10:40', location: 'Chinggis Khaan Golf Course', groupSize: 4, groups: [[{ id: 'a' }, { id: 'b' }, { id: 'c' }]] };
  const invite = { id: 'i', type: 'invite', from: 'Ганзориг', gameId: 'g_inv', gameDate: '2026-05-17', gameTime: '10:40', createdAt: at('2026-05-15T10:05:00') };
  const [card] = noticeList([invite], { games: { g_inv: game }, memberId: 'me', now }).invites;
  assert.deepEqual(inviteWords(card, t, 'mn'), { who: 'Ганзориг', when: 'Ня 5/17 · 10:40', place: 'Chinggis Khaan Golf Course', seats: '3/4 тоглогч' });
  assert.equal(inviteSaid(card, t, 'mn', '10:05'), 'Уншаагүй, Таныг тоглолтод урьсан байна, Ганзориг · Ня 5/17 · 10:40, Chinggis Khaan Golf Course · 3/4 тоглогч, 10:05');
  // Nobody named, no course written: the lines hold what there is, and nothing is said twice or as a gap.
  const [bare] = noticeList([{ ...invite, from: undefined, readAt: 9 }], { games: { g_inv: { ...game, location: undefined } }, memberId: 'me', now }).invites;
  assert.deepEqual(inviteWords(bare, t, 'mn'), { who: '', when: 'Ня 5/17 · 10:40', place: '', seats: '3/4 тоглогч' });
  assert.equal(inviteSaid(bare, t, 'mn', ''), 'Таныг тоглолтод урьсан байна, Ня 5/17 · 10:40, 3/4 тоглогч');
});
