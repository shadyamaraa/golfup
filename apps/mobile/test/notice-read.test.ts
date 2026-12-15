// The member's notices as the app takes them in (src/data/notifications.ts,
// onNotices): each read soundly (@ubgolf/core/notice-record) and known by the
// key it is kept under. That a place with one thing wrong in it stops neither
// the notices screen nor the number on the Account tab — and, since the app
// removes notices that have had their time from the database, that reading
// soundly never removes a notice the rules would have kept, handed the
// record as it stands. Nothing here reads a database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soundNotices } from '@ubgolf/core/notice-record';
import { setLang, t } from '../src/i18n/index.ts';
import { inviteSaid, inviteWords, noticeSaid, noticeWords } from '../src/notices/notice-words.ts';
import { invitedGameIds, noticeList, noticesToClear, unreadOfFold, type AnyNotice, type GamesById } from '../src/notices/notices-model.ts';

const at = (s: string) => new Date(s).getTime();
const NOW = at('2026-05-15T13:30:00');
const DAY = 24 * 3600000;
type Rec = Record<string, unknown>;
const withEntry = (key: string, value: unknown, rest: Rec = {}): Rec =>
  Object.defineProperty({ ...rest }, key, { value, enumerable: true, writable: true, configurable: true });
const NO_WORD = () => withEntry('toString', 1);

const about = (gameId: string, gameDate = '2026-05-16', gameTime = '09:20') => ({ gameId, gameDate, gameTime, gameLocation: 'Sky Resort Golf Club' });
// A member's place as the database keeps it: under each notice's key. Some are still to come, some have had their time,
// some were read long ago: every rule of clearing has a notice to say yes and one to say no.
const NODE = (): Rec => ({
  i1: { type: 'invite', from: 'Ганзориг', ...about('g_inv', '2026-05-16', '10:40'), createdAt: at('2026-05-15T10:05:00') },
  i2: { type: 'invite', from: 'Болд', ...about('g_in'), createdAt: at('2026-05-14T10:05:00') },
  i3: { type: 'invite', from: 'Сараа', ...about('g_gone'), createdAt: at('2026-05-14T09:05:00') },
  t1: { type: 'tn_tee', title: 'Tee time өөрчлөгдлөө', body: 'R2 · 09:20', tnId: 'tn_1_abcd', gameId: 'tn:tn_1_abcd:tee:2', gameDate: '2026-05-16', gameTime: '09:20', createdAt: at('2026-05-15T09:12:00') },
  m1: { type: 'mcup', title: 'Match №3', body: 'ALTAI 2&1', tnId: 'tn_2_efgh', gameId: 'tn:tn_2_efgh', createdAt: at('2026-05-15T08:47:00'), readAt: at('2026-05-01T08:00:00') },
  j1: { type: 'player_joined', from: 'Билгүүн', ...about('g_sky'), createdAt: at('2026-05-15T07:30:00'), readAt: at('2026-05-15T08:00:00') },
  u1: { type: 'game_updated', from: 'Энхбат', changes: 'Тоглогч: 3 → 4', ...about('g_old', '2026-05-12', '14:00'), createdAt: at('2026-05-10T07:05:00') },
  c1: { type: 'tn_sched', kind: 'coach', title: 'Хичээлийн сануулга', body: '11:00', link: '#/coaching', createdAt: at('2026-05-14T18:00:00'), readAt: at('2026-05-14T19:00:00') },
  // Read long ago, about a game still to come: kept while it is still to come.
  n1: { type: 'new_game', from: 'Энхбат', ...about('g_fri', '2026-05-21', '08:30'), createdAt: at('2026-05-01T16:22:00'), readAt: at('2026-05-01T17:00:00') },
  d1: { type: 'game_deleted', from: 'Болд', ...about('g_mon', '2026-05-18', '15:00'), createdAt: at('2026-05-14T13:15:00') },
});
const GAMES: GamesById = {
  g_inv: { id: 'g_inv', date: '2026-05-16', time: '10:40', location: 'Chinggis', groupSize: 4, groups: [[{ id: 'a' }]] },
  g_in: { id: 'g_in', date: '2026-05-16', time: '09:20', groupSize: 4, groups: [[{ id: 'me' }]] },
  g_gone: null,
};

/** The notices as the app took them in before: each record as it stands, known by its key. */
const raw = (data: unknown): AnyNotice[] => Object.entries((data || {}) as Rec)
  .filter(([, v]) => !!v && typeof v === 'object').map(([id, v]) => ({ ...(v as object), id }) as AnyNotice);

function everything(notices: AnyNotice[], now: number) {
  const list = noticeList(notices, { games: GAMES, memberId: 'me', now });
  const rows = list.days.flatMap(d => d.rows);
  return {
    list,
    words: rows.map(r => [noticeWords(r, t, 'mn'), noticeSaid(r, t, 'mn')]),
    invites: list.invites.map(c => [inviteWords(c, t, 'mn'), inviteSaid(c, t, 'mn', '10:05')]),
    folds: rows.map(r => unreadOfFold(notices, r.fold)),
    invited: invitedGameIds(notices, now),
    cleared: noticesToClear(notices, { games: GAMES, memberId: 'me', now: now + 2 * DAY }),
  };
}
function leaves(v: unknown, path: string, into: (path: string, leaf: unknown) => void): void {
  if (Array.isArray(v)) v.forEach((x, i) => leaves(x, `${path}[${i}]`, into));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) leaves(x, `${path}.${k}`, into);
  else into(path, v);
}

test('notices that hold what they should are read as they stand, each known by its key', () => {
  const node = NODE();
  const before = JSON.stringify(node);
  assert.deepEqual(soundNotices(node), raw(node));
  assert.equal(JSON.stringify(node), before);
  assert.deepEqual(soundNotices({ x: { id: 'other', type: 'invite' } }), [{ id: 'x', type: 'invite' }]);
  for (const v of [null, undefined, 5, 'x', [NODE().i1]]) assert.deepEqual(soundNotices(v), [], String(v));
  assert.deepEqual(soundNotices(withEntry('__proto__', NODE().i1, { toString: NODE().i2, ok: 5, i1: NODE().i1 })).map(n => n.id), ['i1']);
});

test('a notice’s game starts when the rules, handed the record, would say it does', () => {
  const read = (gameDate: unknown, gameTime: unknown = '09:20') => soundNotices({ a: { type: 'new_game', gameDate, gameTime } })[0];
  assert.equal(read(['2026-05-16']).gameDate, '2026-05-16');
  assert.equal(read('2026-05-16', 920).gameTime, '920');
  assert.equal(read({ a: 1 }).gameDate, undefined);
  assert.equal(read(0).gameDate, 0);
  assert.equal(read('').gameDate, '');
  assert.equal(read('x'.repeat(500)).gameDate, 'x'.repeat(500));
  assert.equal(read(NO_WORD()).gameDate, undefined);
});

const JUNK: (() => unknown)[] = [
  () => null, () => 0, () => -1, () => 2.5, () => 1e15, () => true, () => 'x', () => '', () => 'invite', () => '2026-05-10', () => '07:00',
  () => [], () => ['2026-05-10'], () => ['2026-05-30'], () => 830, () => ['08:30'], () => ['x', 5], () => ({}), () => ({ x: 1 }), () => 'x'.repeat(300), NO_WORD,
];
function places(v: unknown, path: string[] = [], out: string[][] = []): string[][] {
  if (path.length) out.push(path);
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) places(x, [...path, k], out);
  return out;
}
const NO_SUCH_WORD = /\[object|undefined|NaN|Infinity/;

test('a notice with any one place wrong stops nothing, says nothing it should not, and is never removed where the rules would keep it', () => {
  setLang('mn');
  let tried = 0, compared = 0;
  const attempt = (node: Rec, what: string) => {
    let said: ReturnType<typeof everything> | undefined;
    assert.doesNotThrow(() => { said = everything(soundNotices(node) as AnyNotice[], NOW); }, what);
    leaves(said, '', (path, leaf) => {
      if (typeof leaf === 'string') assert.equal(NO_SUCH_WORD.test(leaf), false, `${what} — ${path} says «${leaf.slice(0, 60)}»`);
      else if (typeof leaf === 'number') assert.equal(Number.isFinite(leaf), true, `${what} — ${path} is ${leaf}`);
    });
    // What the rules clear, handed the records as they stand, where they can read them at all.
    let before: string[] | null = null;
    try { before = noticesToClear(raw(node), { games: GAMES, memberId: 'me', now: NOW + 2 * DAY }); } catch { before = null; }
    if (before) {
      for (const id of said!.cleared) assert.ok(before.includes(id), `${what}: ${id} would be removed, and the rules keep it`);
      compared++;
    }
    tried++;
  };
  const base = NODE();
  for (const path of places(base)) {
    for (const junk of JUNK) {
      const node = NODE();
      let o = node as Record<string, unknown>;
      for (const k of path.slice(0, -1)) o = o[k] as Record<string, unknown>;
      o[path[path.length - 1]] = junk();
      attempt(node, `${path.join('.')} = ${String(junk).slice(6, 30)}`);
    }
  }
  for (const key of Object.keys(base)) {
    for (const entry of ['constructor', '__proto__', 'toString']) {
      const node = NODE();
      Object.defineProperty(node[key] as object, entry, { value: NO_WORD(), enumerable: true, writable: true, configurable: true });
      attempt(node, `${key} has an entry under «${entry}»`);
    }
  }
  assert.ok(tried > 1300, `${tried} places were tried`);
  assert.ok(compared > 1300, `${compared} were compared with the rules as they stand`);
  assert.deepEqual(Object.keys(Object.prototype), []);
});
