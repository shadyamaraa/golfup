import { test } from 'node:test';
import assert from 'node:assert/strict';

// The console's own window, as far as these use it: whether closing it asks first.
const asking = new Set<unknown>();
(globalThis as any).window = {
  addEventListener: (type: string, f: unknown) => { if (type === 'beforeunload') asking.add(f); },
  removeEventListener: (type: string, f: unknown) => { if (type === 'beforeunload') asking.delete(f); },
};
const { cancelResume, keepCancelResume, makingNow, makingTeeTime, watchMaking } = await import('../src/data/tee-making.ts');

const later = <T,>() => {
  let done!: (v: T) => void;
  let fail!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => { done = a; fail = b; });
  return { promise, done, fail };
};
const tick = () => new Promise(r => setTimeout(r, 0));
const RESUME = { id: 'g_new', now: 1, booked: { bookingCode: 'AB12', bookingId: 7, bookingSlotId: 3 }, booking: { status: 'confirmed' }, log: [] };

test('a tee time being made is counted, and its watchers told', async () => {
  let told = 0;
  const stop = watchMaking(() => { told += 1; });
  const run = later<{ ok: true; game: { id: string } }>();
  const made = makingTeeTime({ the: 'form' }, () => run.promise);
  assert.equal(makingNow().flying, 1);
  assert.ok(told >= 1);
  const before = makingNow();
  assert.equal(makingNow(), before, 'the same state until it changes');
  run.done({ ok: true, game: { id: 'g1' } });
  assert.deepEqual(await made, { ok: true, game: { id: 'g1' } });
  assert.equal(makingNow().flying, 0);
  assert.equal(makingNow().unsaved, null);
  assert.equal(asking.size, 0, 'closing the console asks nothing for it');
  stop();
  const now = told;
  await makingTeeTime({}, async () => ({ ok: false as const, why: 'past' }));
  assert.equal(told, now, 'a watcher stopped is told no more');
});

test('a tee time the club booked and no game saved is kept with its form until it is saved', async () => {
  const form = { member: 'u_bat', slot: { slotId: 3 } };
  const failed = await makingTeeTime(form, async () => ({ ok: false as const, why: 'save', message: 'denied', bookingCode: 'AB12', resume: RESUME }));
  assert.equal(failed.ok, false);
  assert.deepEqual(makingNow(), { flying: 0, unsaved: { form, resume: RESUME, code: 'AB12' } });
  assert.equal(asking.size, 1, 'closing the console asks first');

  // Saved again and failed again: the same kept, the console still asks, once.
  await makingTeeTime(form, async () => ({ ok: false as const, why: 'save', message: 'denied', bookingCode: 'AB12', resume: { ...RESUME, log: [1] } }));
  assert.deepEqual(makingNow().unsaved!.resume, { ...RESUME, log: [1] });
  assert.equal(asking.size, 1);

  // Another game saved meanwhile does not let it go.
  await makingTeeTime({}, async () => ({ ok: true as const, game: { id: 'g_other' } }));
  assert.notEqual(makingNow().unsaved, null);

  // A read that fails before the club is asked: kept as it was.
  await assert.rejects(makingTeeTime(form, async () => { throw new Error('offline'); }), /offline/);
  assert.notEqual(makingNow().unsaved, null);
  assert.equal(makingNow().flying, 0);

  // Saved: let go, and closing asks nothing more.
  await makingTeeTime(form, async () => ({ ok: true as const, game: { id: 'g_new' } }));
  assert.deepEqual(makingNow(), { flying: 0, unsaved: null });
  assert.equal(asking.size, 0);
});

test('a game that could not be saved with nothing booked is no loss: not kept', async () => {
  await makingTeeTime({}, async () => ({ ok: false as const, why: 'save', message: 'denied', bookingCode: null, resume: { ...RESUME, booked: null } }));
  assert.equal(makingNow().unsaved, null);
  assert.equal(asking.size, 0);
  await makingTeeTime({}, async () => ({ ok: false as const, why: 'booking', step: 'hold', message: 'full', code: null, status: 409 }));
  assert.equal(makingNow().unsaved, null);
});

test('two at once are both counted', async () => {
  const a = later<{ ok: true; game: { id: string } }>();
  const b = later<{ ok: true; game: { id: string } }>();
  const one = makingTeeTime({}, () => a.promise);
  const two = makingTeeTime({}, () => b.promise);
  assert.equal(makingNow().flying, 2);
  a.done({ ok: true, game: { id: 'a' } });
  await one;
  await tick();
  assert.equal(makingNow().flying, 1);
  b.done({ ok: true, game: { id: 'b' } });
  await two;
  assert.equal(makingNow().flying, 0);
});

test('what a cancel left to do is kept per game until it is done', () => {
  assert.equal(cancelResume('g1'), null);
  keepCancelResume('g1', { cancel: 'ok' });
  assert.deepEqual(cancelResume('g1'), { cancel: 'ok' });
  assert.equal(cancelResume('g2'), null);
  keepCancelResume('g1', null);
  assert.equal(cancelResume('g1'), null);
});
