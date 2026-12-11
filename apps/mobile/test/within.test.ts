import { test } from 'node:test';
import assert from 'node:assert/strict';
import { within } from '../src/data/within.ts';

test('an answer in time is passed on, and so is a refusal', async () => {
  assert.equal(await within(1000, Promise.resolve('ok')), 'ok');
  await assert.rejects(within(1000, Promise.reject(Object.assign(new Error('full'), { status: 409 }))), (err: any) => err.message === 'full' && err.status === 409);
});

test('no answer in time is a refusal named «timeout», with no status: the screen reads it as the connection', async () => {
  const never = new Promise<string>(() => {});
  const started = Date.now();
  await assert.rejects(within(30, never), (err: any) => err.message === 'timeout' && err.status === undefined);
  assert.ok(Date.now() - started >= 25);
});

test('an answer that comes after the waiting stopped changes nothing', async () => {
  let answer: (v: string) => void = () => {};
  const late = new Promise<string>((resolve) => { answer = resolve; });
  const waited = within(20, late);
  await assert.rejects(waited, /timeout/);
  answer('too late');
  await assert.rejects(waited, /timeout/);
});
