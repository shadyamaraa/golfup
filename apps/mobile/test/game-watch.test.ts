import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGameWatch } from '../src/notices/game-watch.ts';
import { noticesToClear, type AnyGame } from '../src/notices/notices-model.ts';

/** A database that is told by hand: who is watching which game, and what each watcher was last told. */
function fakeDatabase() {
  const watchers = new Map<string, Set<(game: AnyGame | null) => void>>();
  const log: string[] = [];
  return {
    log,
    watching: () => [...watchers.entries()].filter(([, set]) => set.size > 0).map(([id]) => id).sort(),
    watch(gameId: string, cb: (game: AnyGame | null) => void) {
      log.push(`start ${gameId}`);
      if (!watchers.has(gameId)) watchers.set(gameId, new Set());
      watchers.get(gameId)!.add(cb);
      return () => { log.push(`stop ${gameId}`); watchers.get(gameId)!.delete(cb); };
    },
    /** Every watcher of a game, as they stood when the word was sent — a stopped one may still hear it. */
    tellers: (gameId: string) => [...(watchers.get(gameId) || [])],
    say(gameId: string, game: AnyGame | null) { [...(watchers.get(gameId) || [])].forEach(cb => cb(game)); },
  };
}

const game = (id: string, more: object = {}): AnyGame => ({ id, date: '2026-05-20', time: '10:00', ...more });

test('the games asked for are watched, and what the database says of each is kept', () => {
  const db = fakeDatabase();
  const watch = createGameWatch(db.watch);
  let told = 0;
  watch.subscribe(() => { told += 1; });
  assert.deepEqual(watch.read(), {});

  watch.want(['g_a', 'g_b']);
  assert.deepEqual(db.watching(), ['g_a', 'g_b']);
  // Nothing is known of a game until the database has spoken: no entry, not «gone».
  assert.deepEqual(watch.read(), {});
  assert.equal(told, 0);

  db.say('g_a', game('g_a'));
  db.say('g_b', null);
  assert.deepEqual(watch.read(), { g_a: game('g_a'), g_b: null });
  assert.equal(told, 2);
});

test('what is read is the same object until a game changes', () => {
  const db = fakeDatabase();
  const watch = createGameWatch(db.watch);
  let told = 0;
  watch.subscribe(() => { told += 1; });
  watch.want(['g_a']);
  db.say('g_a', game('g_a'));
  const before = watch.read();
  assert.equal(watch.read(), before);
  // Asking for the same games again starts nothing, stops nothing and tells nobody.
  watch.want(['g_a']);
  assert.equal(watch.read(), before);
  assert.deepEqual(db.log, ['start g_a']);
  assert.equal(told, 1);
  db.say('g_a', game('g_a', { time: '11:00' }));
  assert.notEqual(watch.read(), before);
  assert.equal(before.g_a!.time, '10:00');
});

test('a game no longer asked for is stopped and forgotten', () => {
  const db = fakeDatabase();
  const watch = createGameWatch(db.watch);
  let told = 0;
  watch.subscribe(() => { told += 1; });
  watch.want(['g_a', 'g_b']);
  db.say('g_a', game('g_a'));
  db.say('g_b', game('g_b'));
  told = 0;

  watch.want(['g_b']);
  assert.deepEqual(db.watching(), ['g_b']);
  assert.deepEqual(watch.read(), { g_b: game('g_b') });
  assert.equal(told, 1);

  watch.want([]);
  assert.deepEqual(db.watching(), []);
  assert.deepEqual(watch.read(), {});
});

test('a watcher that was stopped has no more say', () => {
  const db = fakeDatabase();
  const watch = createGameWatch(db.watch);
  watch.want(['g_a']);
  const [old] = db.tellers('g_a');
  watch.want([]);
  // The database's last word, on its way when the watcher was stopped.
  old(game('g_a'));
  assert.deepEqual(watch.read(), {});
});

test('a game asked for again starts from nothing, not from what it was', () => {
  const db = fakeDatabase();
  const watch = createGameWatch(db.watch);
  const invite = { id: 'n1', type: 'invite', gameId: 'g_a', gameDate: '2026-05-20', gameTime: '10:00' };
  const now = new Date('2026-05-15T13:30:00').getTime();

  // The member is in the game: the invitation has nothing left to answer and is cleared.
  watch.want(['g_a']);
  db.say('g_a', game('g_a', { groups: [[{ id: 'me' }]] }));
  assert.deepEqual(noticesToClear([invite], { games: watch.read(), memberId: 'me', now }), ['n1']);
  watch.want([]);

  // They leave, and are invited again. Until the database has spoken, the new
  // invitation is not judged by the game as it was.
  watch.want(['g_a']);
  assert.deepEqual(watch.read(), {});
  assert.deepEqual(noticesToClear([{ ...invite, id: 'n2' }], { games: watch.read(), memberId: 'me', now }), []);
  db.say('g_a', game('g_a', { groups: [[{ id: 'other' }]] }));
  assert.deepEqual(noticesToClear([{ ...invite, id: 'n2' }], { games: watch.read(), memberId: 'me', now }), []);
});

test('a database that answers at once, from what it already holds, is heard', () => {
  const held: Record<string, AnyGame | null> = { g_a: game('g_a'), g_gone: null };
  const stopped: string[] = [];
  const watch = createGameWatch((gameId, cb) => { cb(held[gameId]); return () => { stopped.push(gameId); }; });
  let told = 0;
  watch.subscribe(() => { told += 1; });
  watch.want(['g_a', 'g_gone']);
  assert.deepEqual(watch.read(), { g_a: game('g_a'), g_gone: null });
  assert.equal(told, 2);
  watch.want([]);
  assert.deepEqual(stopped.sort(), ['g_a', 'g_gone']);
});

test('someone who stops listening is told nothing more, and may do so while being told', () => {
  const db = fakeDatabase();
  const watch = createGameWatch(db.watch);
  const heard: string[] = [];
  const stopFirst = watch.subscribe(() => { heard.push('first'); stopFirst(); });
  watch.subscribe(() => { heard.push('second'); });
  watch.want(['g_a']);
  db.say('g_a', game('g_a'));
  db.say('g_a', game('g_a', { time: '12:00' }));
  assert.deepEqual(heard, ['first', 'second', 'second']);
});
