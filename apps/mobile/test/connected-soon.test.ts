import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectedSoon } from '../src/data/connected-soon.ts';

/** The database's word on the connection, said from outside; `stops` counts how often the watching was stopped. */
function line(first?: boolean) {
  let tell: ((connected: boolean) => void) | null = null;
  const state = { stops: 0, watching: false };
  const watch = (cb: (connected: boolean) => void) => {
    tell = cb;
    state.watching = true;
    if (first !== undefined) cb(first);
    return () => { state.stops += 1; state.watching = false; };
  };
  return { watch, state, say: (connected: boolean) => tell?.(connected) };
}
const turn = () => new Promise(resolve => setImmediate(resolve));

test('connected already: yes at once, and the watching is stopped', async () => {
  const db = line(true);
  assert.equal(await connectedSoon(db.watch, 1000), true);
  await turn();
  assert.deepEqual(db.state, { stops: 1, watching: false });
});

test('«not connected» first, as the database says while it is still reaching out, is not the answer', async () => {
  const db = line(false);
  const asked = connectedSoon(db.watch, 1000);
  let answer: boolean | null = null;
  asked.then((v) => { answer = v; });
  await turn();
  assert.equal(answer, null, 'still waiting');
  db.say(true);
  assert.equal(await asked, true);
  assert.deepEqual(db.state, { stops: 1, watching: false });
});

test('no connection within the wait: no, and the watching is stopped', async () => {
  const db = line(false);
  const started = Date.now();
  assert.equal(await connectedSoon(db.watch, 30), false);
  assert.ok(Date.now() - started >= 25);
  assert.deepEqual(db.state, { stops: 1, watching: false });
  // A connection that comes back later changes nothing, and nothing is stopped twice.
  db.say(true);
  await turn();
  assert.equal(db.state.stops, 1);
});

test('a database that says nothing at all is no connection', async () => {
  const db = line();
  assert.equal(await connectedSoon(db.watch, 20), false);
  assert.deepEqual(db.state, { stops: 1, watching: false });
});

test('the first «connected» is the answer, whatever is said after it', async () => {
  const db = line(false);
  const asked = connectedSoon(db.watch, 1000);
  db.say(true);
  db.say(false);
  assert.equal(await asked, true);
  assert.equal(db.state.stops, 1);
});
