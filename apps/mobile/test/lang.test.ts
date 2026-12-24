import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGS, contentLang, getLang, isLang, onLangChanged, setLang, t, type Key } from '../src/i18n/index.ts';
import { ko } from '../src/i18n/ko.ts';
import { briefDay, dayHeading, dayRange, nthDay, plainDay } from '../src/i18n/dates.ts';

test('the app speaks Mongolian until told otherwise, and tells whoever watches of a change', () => {
  assert.equal(getLang(), 'mn');
  assert.equal(t('tabClub'), 'Бусад');
  let told = 0;
  const off = onLangChanged(() => { told += 1; });
  try {
    setLang('en');
    assert.equal(getLang(), 'en');
    assert.equal(t('tabClub'), 'More');
    assert.equal(told, 1);
    // The same language again is no change: nobody is told, nothing is drawn again.
    setLang('en');
    assert.equal(told, 1);
    setLang('mn');
    assert.equal(t('tabClub'), 'Бусад');
    assert.equal(told, 2);
    // Whoever stopped watching is not told any more.
    off();
    setLang('en');
    assert.equal(told, 2);
  } finally {
    off();
    setLang('mn');
  }
});

test('a watcher that stops watching while it is told does not keep the others from being told', () => {
  const heard: string[] = [];
  const offFirst = onLangChanged(() => { heard.push('first'); offFirst(); });
  const offSecond = onLangChanged(() => { heard.push('second'); });
  try {
    setLang('en');
    assert.deepEqual(heard, ['first', 'second']);
    setLang('mn');
    assert.deepEqual(heard, ['first', 'second', 'second']);
  } finally {
    offFirst();
    offSecond();
    setLang('mn');
  }
});

test('a language is one the app has a dictionary for, and nothing else a phone may have kept', () => {
  assert.deepEqual(LANGS.map(l => l.code), ['mn', 'en', 'ko']);
  assert.equal(isLang('mn'), true);
  assert.equal(isLang('en'), true);
  assert.equal(isLang('ko'), true);
  // V1's Korean code ('kr'), a code in another case, and what is not a code at all.
  for (const v of ['kr', 'KO', 'MN', ' en', '', null, undefined, 0, {}]) assert.equal(isLang(v), false, String(v));
});

test('each language is named in its own words, with a short form of its own', () => {
  assert.deepEqual(LANGS.map(l => l.name), ['Монгол', 'English', '한국어']);
  assert.deepEqual(LANGS.map(l => l.short), ['MN', 'EN', 'KO']);
});

// Korean (step 96): every word the app has, with the same blanks to fill in.
const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
test('the Korean dictionary has every word, none empty, with the blanks the English has', () => {
  setLang('en');
  try {
    const keys = Object.keys(ko) as Key[];
    assert.ok(keys.length > 1000);
    for (const key of keys) {
      assert.ok(ko[key].trim(), key);
      // monthTitle writes the month by its number in Korean, as Mongolian does.
      if (key === 'monthTitle') continue;
      assert.deepEqual(blanks(ko[key]), blanks(t(key)), key);
    }
  } finally {
    setLang('mn');
  }
});

test('in Korean the app speaks Korean, and keeps two-language content in English', () => {
  setLang('ko');
  try {
    assert.equal(t('tabAccount'), '계정');
    assert.equal(t('holeN', { n: 7 }), '7번 홀');
    assert.equal(t('monthTitle', { y: 2027, m: 5, month: 'May' }), '2027년 5월');
    // The brand and the marks are not translated.
    assert.equal(t('appName'), 'UB Golf');
    assert.match(t('marksNotice'), /Handicap Index®/);
    assert.equal(contentLang(), 'en');
  } finally {
    setLang('mn');
  }
  assert.equal(contentLang(), 'mn');
});

test('a day in Korean', () => {
  const now = new Date('2027-05-10T09:00:00');
  assert.equal(dayHeading('2027-05-19', now, { today: '오늘', tomorrow: '내일' }, 'ko'), '5월 19일 · 수요일');
  assert.equal(dayHeading('2027-05-11', now, { today: '오늘', tomorrow: '내일' }, 'ko'), '내일 · 화요일');
  assert.equal(briefDay('2027-05-16', 'ko'), '일 5/16');
  assert.equal(dayRange('2027-05-08', '2027-05-09', 'ko'), '5월 8–9일');
  assert.equal(dayRange('2027-05-30', '2027-06-01', 'ko'), '5월 30일 – 6월 1일');
  assert.equal(plainDay(new Date('2026-05-14T10:00:00').getTime(), now, 'ko'), '2026년 5월 14일');
  assert.equal(nthDay(2, 'ko'), '2일차');
});

// A screen reads its words when it is drawn. The root layout is what draws
// them all again when the language changes: without the key on its
// navigator a change of language would show on no screen already open.
test('the root layout draws every screen again when the language changes', () => {
  const root = readFileSync(new URL('../src/app/_layout.tsx', import.meta.url), 'utf8');
  assert.match(root, /const lang = useLang\(\);/);
  assert.match(root, /<Stack key=\{lang\}/);
});
