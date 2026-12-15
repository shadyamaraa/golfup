import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openWrites } from '../src/data/open-writes.ts';

/** A promise settled from outside, as the database settles a write. */
function write() {
  let take!: () => void;
  let refuse!: (e: Error) => void;
  const promise = new Promise<void>((resolve, reject) => { take = resolve; refuse = reject; });
  return { promise, take, refuse };
}
const turn = () => new Promise(resolve => setImmediate(resolve));

test('a write is counted until the database has answered, taken or refused', async () => {
  const open = openWrites();
  const seen: number[] = [];
  open.watch(n => seen.push(n));
  assert.deepEqual(seen, [0], 'told at once');
  const a = write();
  const b = write();
  assert.equal(open.track(a.promise), a.promise, 'the caller keeps the write\'s own promise');
  open.track(b.promise).catch(() => {});
  assert.deepEqual(seen, [0, 1, 2]);
  a.take();
  await turn();
  assert.deepEqual(seen, [0, 1, 2, 1]);
  b.refuse(new Error('PERMISSION_DENIED'));
  await turn();
  assert.deepEqual(seen, [0, 1, 2, 1, 0], 'a refused write is not on its way either');
});

test('a screen opened later is told what is still unsent, and stops hearing once it has gone', async () => {
  const open = openWrites();
  const held = write();
  open.track(held.promise);
  const seen: number[] = [];
  const stop = open.watch(n => seen.push(n));
  assert.deepEqual(seen, [1], 'the stroke entered before the screen was opened');
  stop();
  held.take();
  await turn();
  assert.deepEqual(seen, [1]);
  const again: number[] = [];
  open.watch(n => again.push(n));
  assert.deepEqual(again, [0]);
});

test('a refused write does not become an unhandled rejection of the counter\'s own', async () => {
  const open = openWrites();
  const w = write();
  const tracked = open.track(w.promise);
  let caught = false;
  tracked.catch(() => { caught = true; });
  w.refuse(new Error('no'));
  await turn();
  assert.equal(caught, true);
});
