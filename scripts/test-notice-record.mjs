// packages/core/src/notice-record.js — a member's notices as the V2 app reads
// them: each a copy in which the places the rules read hold what they should,
// known by the key it is kept under. That a notice that holds what it should
// comes back as it stands; that each place is held to its kind; and that any
// notice at all, read this way, can be handed to the rules of notices.js.
// Nothing here reads a database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { soundNotice, soundNotices } from '../packages/core/src/notice-record.js';
import { activeNoticeCount, noticeExpired, noticeGroups, noticeHasOwnWords, noticePage, noticeStartMs } from '../packages/core/src/notices.js';

const withEntry = (key, value, rest = {}) =>
  Object.defineProperty({ ...rest }, key, { value, enumerable: true, writable: true, configurable: true });
const NO_WORD = () => withEntry('toString', 1);
const N = () => ({
  type: 'invite', from: 'Ганзориг', gameId: 'g_1', gameDate: '2026-05-16', gameTime: '09:20', gameLocation: 'Sky',
  changes: 'Цаг', title: 'Гарчиг', body: 'Мөр', tnId: 'tn_1', link: '#/coaching', createdAt: 1, readAt: 2, kind: 'coach', round: 2,
});

test('a notice that holds what it should comes back as it stands, known by its key', () => {
  assert.deepEqual(soundNotice(N()), N());
  assert.deepEqual(soundNotices({ a: N(), b: { ...N(), id: 'x' } }), [{ ...N(), id: 'a' }, { ...N(), id: 'b' }]);
  const n = N();
  soundNotice(n);
  assert.deepEqual(n, N());
});

test('what is no notice is left out, and so is one kept under a name every object answers to', () => {
  for (const v of [null, 5, 'x', [N()]]) assert.equal(soundNotice(v), null);
  assert.deepEqual(soundNotices({ a: 5, b: null, c: [N()], '': N() }), []);
  assert.deepEqual(soundNotices(withEntry('__proto__', N(), { constructor: N(), d: N() })).map(n => n.id), ['d']);
  for (const v of [null, undefined, [N()], 'x']) assert.deepEqual(soundNotices(v), []);
});

test('each place held to its kind', () => {
  const n = soundNotice({
    type: 'x'.repeat(65), from: 5, gameLocation: [], changes: {}, title: true, body: NO_WORD(), tnId: 1, link: ['#/x'],
    createdAt: 'x', readAt: '5', gameId: { a: 1 }, extra: NO_WORD(),
  });
  assert.deepEqual(n, { extra: {} });
  assert.equal(soundNotice({ gameId: 5 }).gameId, 5);
  assert.equal(soundNotice({ gameId: 'tn:tn_1:tee:2' }).gameId, 'tn:tn_1:tee:2');
  // A moment is a number no date refuses: none at nought or before, none past the last a date can name.
  for (const at of [0, -1, 8.64e15 + 1, Infinity, '1747000000000']) assert.deepEqual(soundNotice({ createdAt: at, readAt: at }), {}, String(at));
  assert.deepEqual(soundNotice({ createdAt: 8.64e15, readAt: 1747000000000 }), { createdAt: 8.64e15, readAt: 1747000000000 });
});

test('the start is read as the rules read it: the same notices have had their time', () => {
  const now = new Date('2026-05-15T12:00:00').getTime();
  const starts = [undefined, null, 0, '', '2026-05-16', '2026-05-10', ['2026-05-10'], ['2026-05-30'], 20260516, true, {}, { a: 1 }, 'x'.repeat(300)];
  const times = [undefined, '09:20', 920, ['09:20'], [], '', '9:20'];
  for (const gameDate of starts) for (const gameTime of times) {
    const record = { gameDate, gameTime };
    const sound = soundNotice(record);
    assert.equal(noticeStartMs(sound), noticeStartMs(record), JSON.stringify(record));
    assert.equal(noticeExpired(sound, now), noticeExpired(record, now), JSON.stringify(record));
  }
  // What the rules cannot read at all is a notice with no start.
  assert.equal(noticeStartMs(soundNotice({ gameDate: NO_WORD(), gameTime: '09:20' })), null);
});

test('any notice, read this way, can be handed to the rules', () => {
  const JUNK = [null, 0, 1.5, true, 'x', '', [], ['a'], {}, { x: 1 }, NO_WORD(), 'x'.repeat(5000)];
  let tried = 0;
  for (const key of Object.keys(N())) {
    for (const v of JUNK) {
      const node = { a: { ...N(), [key]: v }, b: N() };
      assert.doesNotThrow(() => {
        const list = soundNotices(node);
        activeNoticeCount(list, 0);
        noticeGroups(list);
        list.forEach((n) => { noticeExpired(n, 0); noticeHasOwnWords(n); noticePage(n); });
      }, `${key} = ${String(v?.constructor?.name)}`);
      tried++;
    }
  }
  assert.ok(tried > 150);
});
