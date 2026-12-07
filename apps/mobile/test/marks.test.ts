import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatHandicapIndex, formatWholeHandicap, MARK } from '../src/i18n/marks.ts';
import { setLang, t } from '../src/i18n/index.ts';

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

test('the ownership notice names every WHS mark the app uses, as the guide writes it', () => {
  const named = [MARK.whs, MARK.handicapIndex, MARK.lowHandicapIndex, MARK.scoreDifferential, MARK.courseHandicap,
    MARK.playingHandicap, MARK.courseRating, MARK.slopeRating, MARK.ghin, MARK.usga];
  for (const lang of ['mn', 'en'] as const) {
    setLang(lang);
    const notice = t('marksNotice');
    for (const mark of named) assert.ok(notice.includes(mark), `${lang}: ${mark}`);
    assert.ok(notice.includes('The R&A'), lang);
  }
  setLang('mn');
});
