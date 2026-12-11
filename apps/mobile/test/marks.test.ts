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
  assert.deepEqual([' 14.2 ', '7', '12.34', '-7', 54, '054'].map(formatHandicapIndex), ['14.2', '7.0', '12.3', '+7.0', '54.0', '54.0']);
  // A number is read as the number it is, however small.
  assert.deepEqual([1e-7, -1e-7, 0.05, 53.96].map(formatHandicapIndex), ['0.0', '0.0', '0.1', '54.0']);
  for (const nh of ['NH', 'nh', ' nH ', 'Nh\n']) assert.equal(formatHandicapIndex(nh), 'NH', nh);
  // What is no word and no number is none; so is a blank word, and a word that is not written as a number is.
  for (const none of [undefined, '', '   ', '\n', true, false, [], [5], ['5'], {}, { hi: 5 }, NaN, Infinity, -Infinity, 10n, '0x10', '0b11', '1e1', '.5', '5.', '1,2', '--1', '+-1', '1 2', 'Infinity', 'NaN', 'NHX', 'xnhx', 'N H']) {
    assert.equal(formatHandicapIndex(none), '—', typeof none === 'bigint' ? 'a bigint' : JSON.stringify(none) ?? String(none));
  }
  // Nought has no sign: neither as it is kept, nor where a number rounds to it.
  for (const nought of [0, -0, '0', '+0', '-0', '0.0', '+0.0', -0.04, 0.04, '-0.04']) assert.equal(formatHandicapIndex(nought), '0.0', String(nought));
  assert.equal(formatHandicapIndex(-0.05), '+0.1');
});

test('Handicap Index: an index the committee has set keeps the letter GHIN writes after it', () => {
  assert.equal(formatHandicapIndex('12.3M'), '12.3M');
  assert.equal(formatHandicapIndex(' 12.3m '), '12.3M');
  assert.equal(formatHandicapIndex('+1.2M'), '+1.2M');
  assert.equal(formatHandicapIndex('-1.2M'), '+1.2M');
  assert.equal(formatHandicapIndex('7M'), '7.0M');
  assert.equal(formatHandicapIndex('0M'), '0.0M');
  assert.equal(formatHandicapIndex('54.0M'), '54.0M');
  // One letter, straight after the figures of an index: nothing else is read as one.
  for (const none of ['12.3MM', '12.3 M', 'M12.3', '12.34M', '123.4M', '.5M', '5.M', '1e1M', 'M', 'WD', '12.3Ё', '12.3!']) {
    assert.equal(formatHandicapIndex(none), '—', none);
  }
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
  assert.equal(MARK.lowHiShort, 'Low H.I.™');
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
