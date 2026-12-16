// What the step that opens times leaves for the desk to say (16d).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deskNews, takeDeskNews } from '../src/coaching/desk-news.ts';

test('what the step left is said once, and the last of two stands', () => {
  assert.equal(takeDeskNews(), null);
  deskNews('12 цаг нээгдлээ.');
  assert.equal(takeDeskNews(), '12 цаг нээгдлээ.');
  assert.equal(takeDeskNews(), null);
  deskNews('1 цаг нээгдлээ.');
  deskNews('2 цаг нээгдлээ.');
  assert.equal(takeDeskNews(), '2 цаг нээгдлээ.');
  assert.equal(takeDeskNews(), null);
});
