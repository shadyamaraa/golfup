import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_WITHIN_MS, SETUP_STEPS, countryWrite, nextStep, saveCountry, stepBefore } from '../src/welcome/setup-model.ts';

const ME = 'u_1700000000000_abc123';

test('three steps in order: what the app is for, the language, the country', () => {
  assert.deepEqual([...SETUP_STEPS], ['points', 'language', 'country']);
  assert.deepEqual(SETUP_STEPS.map(nextStep), ['language', 'country', null]);
  assert.deepEqual(SETUP_STEPS.map(stepBefore), [null, 'points', 'language']);
});

test('the country is written to the member\'s own record, at its one place, and nothing else is', () => {
  assert.deepEqual(countryWrite(ME, 'KR'), { [`users/${ME}/country`]: 'KR' });
  for (const code of ['kr', 'XX', '', null, undefined, 7, ['KR']]) assert.equal(countryWrite(ME, code), null, String(code));
  for (const id of ['', null, undefined, 7, 'a/b', '..', 'u.1', 'u#1', 'u$1', 'u[1]']) assert.equal(countryWrite(id, 'KR'), null, String(id));
});

test('a save: written and answered is saved; refused or unanswered in time is failed; nothing to write sends nothing', async () => {
  const sent: unknown[] = [];
  const io = (answer: 'ok' | 'no' | 'never') => ({
    write: (id: string, writes: Record<string, unknown>) => {
      sent.push([id, writes]);
      return answer === 'ok' ? Promise.resolve() : answer === 'no' ? Promise.reject(new Error('PERMISSION_DENIED')) : new Promise<void>(() => {});
    },
    within: <T,>(ms: number, p: Promise<T>) => {
      assert.equal(ms, SAVE_WITHIN_MS);
      return Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('timeout')), 5))]);
    },
  });
  assert.equal(await saveCountry(io('ok'), ME, 'JP'), 'saved');
  assert.equal(await saveCountry(io('no'), ME, 'JP'), 'failed');
  assert.equal(await saveCountry(io('never'), ME, 'JP'), 'failed');
  assert.deepEqual(sent, [[ME, { [`users/${ME}/country`]: 'JP' }], [ME, { [`users/${ME}/country`]: 'JP' }], [ME, { [`users/${ME}/country`]: 'JP' }]]);
  sent.length = 0;
  assert.equal(await saveCountry(io('ok'), null, 'JP'), 'none');
  assert.equal(await saveCountry(io('ok'), ME, 'XX'), 'none');
  assert.deepEqual(sent, []);
  assert.equal(SAVE_WITHIN_MS, 15000);
});
