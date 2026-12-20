import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { GUIDE, guideTopic } from '../src/guide/guide-content.ts';
import { setLang, t, type Key } from '../src/i18n/index.ts';

// The buttons, rows and tabs the guide names, by the keys that put their words on the screen.
const NAMED: Key[] = [
  'tabHome', 'tabPlay', 'tabClub', 'tabAccount', 'homeBook', 'svContinue', 'createGame', 'stepWhere', 'stepFormat',
  'stepReview', 'join', 'decline', 'notices', 'mpEnterScore', 'share', 'tnPicShare', 'playTournaments', 'mpSub',
  'foodMenu', 'placeOrder', 'myOrders', 'svCoach', 'coBookTitle', 'cpJoinTitle', 'settings', 'save', 'profileHandicap',
];
// Drawn, not said: the bottom bar's «+»; the map's «2D» and «3D», which are the same in every language.
const DRAWN = ['+', '2D', '3D'];

test('every word the guide quotes is a word the app shows, in the same language', () => {
  for (const lang of ['mn', 'en'] as const) {
    setLang(lang);
    const shown = new Set([...NAMED.map(k => t(k)), ...DRAWN]);
    for (const topic of GUIDE) {
      const text = [topic.title[lang], topic.lead[lang], ...topic.steps.map(s => s[lang])].join(' ');
      const quoted = [...text.matchAll(/«([^»]+)»/g)].map(m => m[1]);
      for (const q of quoted) assert.ok(shown.has(q), `${lang} ${topic.id}: «${q}»`);
    }
  }
  setLang('mn');
});

test('every topic says it all in both languages, and goes where a screen is', () => {
  const ids = new Set<string>();
  for (const topic of GUIDE) {
    assert.ok(!ids.has(topic.id), topic.id); ids.add(topic.id);
    for (const w of [topic.title, topic.lead, ...topic.steps]) {
      assert.ok(w.mn.trim() && w.en.trim(), topic.id);
      assert.ok(/[А-Яа-яӨөҮү]/.test(w.mn), `${topic.id} mn: ${w.mn}`);
    }
    assert.ok(topic.steps.length >= 3 && topic.steps.length <= 5, topic.id);
    if (topic.go) {
      const at: Record<string, string> = {
        '/': 'src/app/(tabs)/index.tsx', '/play': 'src/app/(tabs)/play/index.tsx', '/new-game': 'src/app/new-game.tsx',
        '/menu': 'src/app/menu.tsx', '/club/coaching': 'src/app/(tabs)/club/coaching/index.tsx',
        '/account/settings': 'src/app/(tabs)/account/settings.tsx', '/account/notices': 'src/app/(tabs)/account/notices.tsx',
      };
      assert.ok(at[topic.go] && existsSync(at[topic.go]), `${topic.id}: ${topic.go}`);
    }
  }
});

test('a topic is found by its id alone', () => {
  assert.equal(guideTopic('food')?.id, 'food');
  for (const bad of ['', 'Food', null, undefined, 7, ['food'], 'toString', '__proto__']) assert.equal(guideTopic(bad), null, String(bad));
});
