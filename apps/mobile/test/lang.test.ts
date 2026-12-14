import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGS, getLang, isLang, onLangChanged, setLang, t } from '../src/i18n/index.ts';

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
  assert.deepEqual(LANGS.map(l => l.code), ['mn', 'en']);
  assert.equal(isLang('mn'), true);
  assert.equal(isLang('en'), true);
  // V1's Korean ('kr'), a code in another case, and what is not a code at all.
  for (const v of ['kr', 'ko', 'MN', ' en', '', null, undefined, 0, {}]) assert.equal(isLang(v), false, String(v));
});

test('each language is named in its own words, with a short form of its own', () => {
  assert.deepEqual(LANGS.map(l => l.name), ['Монгол', 'English']);
  assert.deepEqual(LANGS.map(l => l.short), ['MN', 'EN']);
});

// A screen reads its words when it is drawn. The root layout is what draws
// them all again when the language changes: without the key on its
// navigator a change of language would show on no screen already open.
test('the root layout draws every screen again when the language changes', () => {
  const root = readFileSync(new URL('../src/app/_layout.tsx', import.meta.url), 'utf8');
  assert.match(root, /const lang = useLang\(\);/);
  assert.match(root, /<Stack key=\{lang\}/);
});
