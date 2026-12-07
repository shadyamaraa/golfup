import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatHandicapIndex, formatWholeHandicap, MARK } from '../src/i18n/marks.ts';

test('Handicap Index: one decimal, plus sign for better than scratch', () => {
  assert.equal(formatHandicapIndex('14.2'), '14.2');
  assert.equal(formatHandicapIndex(9.7), '9.7');
  assert.equal(formatHandicapIndex(10), '10.0');
  assert.equal(formatHandicapIndex('+1.2'), '+1.2');
  assert.equal(formatHandicapIndex(-1.2), '+1.2');
  assert.equal(formatHandicapIndex('NH'), 'NH');
  assert.equal(formatHandicapIndex(null), '—');
  assert.equal(formatHandicapIndex('abc'), '—');
});

test('Course and Playing Handicap: whole numbers, plus when better than zero', () => {
  assert.equal(formatWholeHandicap(17.6), '18');
  assert.equal(formatWholeHandicap(-2), '+2');
  assert.equal(formatWholeHandicap(0), '0');
  assert.equal(formatWholeHandicap(undefined), '—');
});

test('marks carry their symbols', () => {
  assert.equal(MARK.handicapIndex, 'Handicap Index®');
  assert.equal(MARK.hiShort, 'H.I.™');
  assert.equal(MARK.diffShort, 'Diff.™');
});
