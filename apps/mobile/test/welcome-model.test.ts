import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { within } from '../src/data/within.ts';
import { setLang, t, type Key } from '../src/i18n/index.ts';
import { READ_WITHIN_MS, WELCOME_POINTS, doorOf, makeWelcome, seenOf, type Welcomed, type WelcomeIo } from '../src/welcome/welcome-model.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const tick = () => new Promise<void>(resolve => setImmediate(resolve));

// A phone's store for a test: what it keeps, how it answers, and what was asked of it.
function phone(over: Partial<WelcomeIo> = {}, kept: unknown = null) {
  const did = { reads: 0, saves: 0, warned: [] as unknown[], waits: [] as number[] };
  const io: WelcomeIo = {
    read: () => { did.reads += 1; return Promise.resolve(kept); },
    save: () => { did.saves += 1; return Promise.resolve(); },
    within: (ms, promise) => { did.waits.push(ms); return promise; },
    warn: (why) => { did.warned.push(why); },
    ...over,
  };
  return { io, did };
}

test('anything a phone kept under the mark says the welcome was shown, and nothing else does', () => {
  for (const kept of ['1', 'true', 'x', ' ', '0', 'false']) assert.equal(seenOf(kept), true, JSON.stringify(kept));
  for (const kept of ['', null, undefined, 0, 1, true, false, NaN, {}, [], ['1'], { 1: '1' }]) assert.equal(seenOf(kept), false, JSON.stringify(kept));
});

test('which door is open: the sign-in for nobody, the welcome once, the app after it, and nothing while either is unknown', () => {
  const doors = (['loading', 'signed-out', 'signed-in'] as const).map(state => (['unread', 'new', 'seen'] as const).map(welcomed => doorOf(state, welcomed)));
  assert.deepEqual(doors, [
    ['wait', 'wait', 'wait'],
    // Whoever is signed out needs no mark: the sign-in does not wait for the phone to say.
    ['sign-in', 'sign-in', 'sign-in'],
    ['wait', 'welcome', 'app'],
  ]);
  // A state that is none of the three opens nothing.
  assert.equal(doorOf('gone' as never, 'seen'), 'wait');
  assert.equal(doorOf('signed-in', 'other' as never), 'app');
});

test('the welcome tells three things, numbered in order, each with words of its own in both languages', () => {
  assert.deepEqual(WELCOME_POINTS.map(point => point.n), ['1', '2', '3']);
  const keys = WELCOME_POINTS.flatMap(point => [point.title, point.body]);
  assert.equal(new Set(keys).size, 6);
  const said = (lang: 'mn' | 'en') => { setLang(lang); try { return keys.map(key => t(key)); } finally { setLang('mn'); } };
  const [mn, en] = [said('mn'), said('en')];
  for (const words of [...mn, ...en]) assert.ok(words.trim().length > 3 && !/^onboard/.test(words), words);
  assert.equal(new Set([...mn, ...en]).size, 12);
});

// V1 says the same things in its own card (src/app.js: showOnboarding), and
// the app keeps V1's keys and words: both dictionaries, letter for letter.
test('the words are V1\'s own, in Mongolian and in English', () => {
  const v1 = read('../../../src/i18n.js');
  const keys: Key[] = ['onboardWelcome', 'onboardDone', 'onboardNext', 'onboardSkip', ...WELCOME_POINTS.flatMap(point => [point.title, point.body])];
  for (const key of keys) {
    const found = [...v1.matchAll(new RegExp(`\\b${key}: '((?:[^'\\\\]|\\\\.)*)'`, 'g'))].map(m => m[1]);
    // V1 has three dictionaries, in this order: Mongolian, English, Korean.
    assert.equal(found.length, 3, key);
    setLang('mn');
    assert.equal(t(key), found[0], key);
    setLang('en');
    try { assert.equal(t(key), found[1], key); } finally { setLang('mn'); }
  }
  // «Цааш» and «Алгасах», which V1's card has too, came with the first-run setup (step 68).
});

test('an English welcome says nothing in Mongolian', () => {
  setLang('en');
  try {
    const words = [t('appName'), t('onboardWelcome'), t('onboardDone'), ...WELCOME_POINTS.flatMap(point => [t(point.title), t(point.body)])];
    for (const said of words) assert.doesNotMatch(said, /[Ѐ-ӿ]/, said);
  } finally { setLang('mn'); }
});

test('a phone that kept nothing has not shown the welcome; one that kept the mark has', async () => {
  for (const [kept, known] of [[null, 'new'], [undefined, 'new'], ['', 'new'], ['1', 'seen'], ['anything', 'seen'], [1, 'new'], [{}, 'new']] as [unknown, Welcomed][]) {
    const { io, did } = phone({}, kept);
    const welcome = makeWelcome(io);
    assert.equal(welcome.get(), 'unread');
    await welcome.read();
    assert.equal(welcome.get(), known, JSON.stringify(kept));
    assert.deepEqual([did.reads, did.saves, did.warned.length], [1, 0, 0]);
    assert.deepEqual(did.waits, [READ_WITHIN_MS]);
  }
});

test('the phone is asked once, however often the app asks', async () => {
  const { io, did } = phone();
  const welcome = makeWelcome(io);
  await Promise.all([welcome.read(), welcome.read(), welcome.read()]);
  await welcome.read();
  assert.equal(did.reads, 1);
  assert.equal(welcome.get(), 'new');
});

test('a phone that cannot say is taken as one that has shown the welcome, and the reason is warned of', async () => {
  const refusals: [string, Partial<WelcomeIo>][] = [
    ['rejects', { read: () => Promise.reject(new Error('no store')) }],
    ['throws', { read: () => { throw new Error('no store'); } }],
    ['hands back no promise that can be read', { read: () => ({ then() { throw new Error('no store'); } }) as never }],
  ];
  for (const [how, over] of refusals) {
    const { io, did } = phone(over);
    const welcome = makeWelcome(io);
    await welcome.read();
    assert.equal(welcome.get(), 'seen', how);
    assert.equal(did.warned.length, 1, how);
    assert.equal((did.warned[0] as Error).message, 'no store', how);
    assert.equal(did.saves, 0, how);
  }
});

test('a phone that does not answer in two seconds is taken as one that has shown it, and a late answer changes nothing', async (ctx) => {
  assert.equal(READ_WITHIN_MS, 2000);
  ctx.mock.timers.enable({ apis: ['setTimeout'] });
  let answer: (kept: unknown) => void = () => {};
  const { io, did } = phone({ within, read: () => new Promise(resolve => { answer = resolve; }) });
  const welcome = makeWelcome(io);
  let told = 0;
  welcome.watch(() => { told += 1; });
  const reading = welcome.read();
  ctx.mock.timers.tick(READ_WITHIN_MS - 1);
  await tick();
  assert.equal(welcome.get(), 'unread');
  ctx.mock.timers.tick(1);
  await reading;
  assert.equal(welcome.get(), 'seen');
  assert.equal((did.warned[0] as Error).message, 'timeout');
  // The phone answers after all: nothing kept. The app has opened, and stays open.
  answer(null);
  await tick();
  assert.equal(welcome.get(), 'seen');
  assert.equal(told, 1);
});

test('an answer in time is taken, a moment before the two seconds are up', async (ctx) => {
  ctx.mock.timers.enable({ apis: ['setTimeout'] });
  let answer: (kept: unknown) => void = () => {};
  const { io, did } = phone({ within, read: () => new Promise(resolve => { answer = resolve; }) });
  const welcome = makeWelcome(io);
  const reading = welcome.read();
  ctx.mock.timers.tick(READ_WITHIN_MS - 1);
  answer(null);
  await reading;
  assert.equal(welcome.get(), 'new');
  assert.equal(did.warned.length, 0);
});

test('going on opens the app at once and keeps the mark, once', async () => {
  const { io, did } = phone();
  const welcome = makeWelcome(io);
  await welcome.read();
  const heard: Welcomed[] = [];
  let keptWhenTold = -1;
  welcome.watch(() => { heard.push(welcome.get()); keptWhenTold = did.saves; });
  welcome.done();
  // The app opens first, and the phone is told to keep the mark behind it.
  assert.equal(keptWhenTold, 0);
  // At once: the app does not wait for the phone to have kept it.
  assert.equal(welcome.get(), 'seen');
  assert.deepEqual(heard, ['seen']);
  assert.equal(did.saves, 1);
  // Pressed again while the welcome is on its way out: nothing is kept twice, nobody is told twice.
  welcome.done();
  welcome.done();
  await tick();
  assert.deepEqual([did.reads, did.saves, did.warned.length], [1, 1, 0]);
  assert.deepEqual(heard, ['seen']);
});

test('a mark that cannot be kept is warned of, and the app stays open', async () => {
  const refusals: [string, Partial<WelcomeIo>][] = [
    ['rejects', { save: () => Promise.reject(new Error('full')) }],
    ['throws', { save: () => { throw new Error('full'); } }],
  ];
  for (const [how, over] of refusals) {
    const { io, did } = phone(over);
    const welcome = makeWelcome(io);
    await welcome.read();
    assert.doesNotThrow(() => welcome.done(), how);
    await tick();
    assert.equal(welcome.get(), 'seen', how);
    assert.equal((did.warned[0] as Error).message, 'full', how);
  }
});

test('whoever watches is told of each change once, and whoever stopped watching is not told any more', async () => {
  const { io, did } = phone();
  const welcome = makeWelcome(io);
  const heard: string[] = [];
  const offFirst = welcome.watch(() => { heard.push(`first ${welcome.get()}`); offFirst(); });
  const offSecond = welcome.watch(() => { heard.push(`second ${welcome.get()}`); });
  await welcome.read();
  // A watcher that stops watching while it is told does not keep the next from being told.
  assert.deepEqual(heard, ['first new', 'second new']);
  welcome.done();
  assert.deepEqual(heard, ['first new', 'second new', 'second seen']);
  // Seen already: going on is no change — nobody is told, and the phone is told to keep nothing more.
  welcome.done();
  assert.deepEqual(heard, ['first new', 'second new', 'second seen']);
  offSecond();
  assert.equal(did.saves, 1);
});

test('a watcher that starts watching while the others are told is not told of that change, but of the next', async () => {
  const { io } = phone();
  const welcome = makeWelcome(io);
  const heard: string[] = [];
  let started = false;
  welcome.watch(() => {
    heard.push(`first ${welcome.get()}`);
    if (!started) { started = true; welcome.watch(() => { heard.push(`late ${welcome.get()}`); }); }
  });
  await welcome.read();
  assert.deepEqual(heard, ['first new']);
  welcome.done();
  assert.deepEqual(heard, ['first new', 'first seen', 'late seen']);
});

test('a member who went on before the phone answered stays in the app, whatever the phone then says', async () => {
  let answer: (kept: unknown) => void = () => {};
  const { io, did } = phone({ read: () => new Promise(resolve => { answer = resolve; }) });
  const welcome = makeWelcome(io);
  const reading = welcome.read();
  welcome.done();
  answer(null);
  await reading;
  assert.equal(welcome.get(), 'seen');
  assert.equal(did.saves, 1);
  // And a phone that was never asked is not asked after the member went on.
  const other = phone();
  const second = makeWelcome(other.io);
  second.done();
  await second.read();
  assert.deepEqual([second.get(), other.did.reads, other.did.saves], ['seen', 0, 1]);
});

test('two runs of the app keep their own knowledge of the mark', async () => {
  const [a, b] = [makeWelcome(phone({}, null).io), makeWelcome(phone({}, '1').io)];
  await Promise.all([a.read(), b.read()]);
  assert.deepEqual([a.get(), b.get()], ['new', 'seen']);
});

// The root is what holds the three doors apart: the tabs and every screen
// over them behind one guard, the welcome behind its own, the sign-in behind
// a third, each from doorOf — so that no screen of the app is drawn, and
// nothing read for one, behind the welcome.
test('the root opens one door at a time, as doorOf says', () => {
  const root = read('../src/app/_layout.tsx');
  assert.match(root, /const door = doorOf\(state, useWelcomed\(\)\);/);
  assert.match(root, /const ready = fontsReady && langReady && door !== 'wait';/);
  const groups = [...root.matchAll(/<Stack\.Protected guard=\{([^}]*)\}>([\s\S]*?)<\/Stack\.Protected>/g)].map(m => [m[1], [...m[2].matchAll(/name="([^"]+)"/g)].map(n => n[1])] as const);
  assert.deepEqual(groups.map(([guard]) => guard), ["door === 'app'", "door === 'welcome'", "door === 'sign-in'"]);
  assert.deepEqual(groups[1][1], ['welcome']);
  assert.deepEqual(groups[2][1], ['sign-in']);
  assert.equal(groups[0][1][0], '(tabs)');
  assert.ok(!groups[0][1].includes('welcome') && !groups[0][1].includes('sign-in'));
  // No screen is named outside a guard.
  assert.equal([...root.matchAll(/<Stack\.Screen /g)].length, groups.reduce((n, [, names]) => n + names.length, 0));
});

test('the welcome\'s mark reads no database and no member: its files take nothing but the phone\'s mark', () => {
  const files = ['../src/welcome/welcome-model.ts', '../src/welcome/use-welcome.ts', '../src/app/welcome.tsx', '../src/data/welcome.ts', '../src/welcome/setup-model.ts'];
  const taken = files.flatMap(file => [...read(file).matchAll(/from '([^']+)'/g)].map(m => m[1]));
  for (const from of taken) assert.doesNotMatch(from, /firebase|use-session|\/data\/(?!welcome'?$|within'?$)/, from);
  // The setup's screen (step 68) takes the member, the phone's language and the one write of the member's own details, and no more.
  const screen = [...read('../src/welcome/welcome-screen.tsx').matchAll(/from '([^']+)'/g)].map(m => m[1]);
  assert.deepEqual(screen.filter(from => /data\/|firebase/.test(from)).sort(), ['../data/lang', '../data/settings', '../data/use-session', '../data/within']);
  assert.match(read('../src/welcome/welcome-screen.tsx'), /import \{ writeOwnHalves \} from '\.\.\/data\/settings';/);
  assert.equal([...read('../src/welcome/welcome-screen.tsx').matchAll(/writeOwnHalves/g)].length, 2, 'imported, and handed to saveCountry once');
  const store = read('../src/data/welcome.ts');
  assert.match(store, /const KEY = 'ubgolf_welcomed';/);
  // One key, read and written through the phone's own store and nothing else.
  assert.deepEqual([...store.matchAll(/AsyncStorage\.(\w+)\(([^)]*)\)/g)].map(m => `${m[1]}(${m[2]})`), ['getItem(KEY)', "setItem(KEY, '1')"]);
  // The mark is not the language's.
  assert.doesNotMatch(read('../src/data/lang.ts'), /ubgolf_welcomed/);
});

// The hooks cannot be run here (they need React and a phone's store), so what
// ties the rules to the phone is held to its lines: one keeping of the mark,
// read through the phone's own store within the app's wait, asked for when
// the root is first drawn; and the screen's one button is the going on.
test('the keeping of the mark is tied to the phone\'s store, and the screen\'s button is the going on', () => {
  const hooks = read('../src/welcome/use-welcome.ts');
  assert.match(hooks, /import \{ loadWelcomeMark, saveWelcomeMark \} from '\.\.\/data\/welcome';/);
  assert.match(hooks, /import \{ within \} from '\.\.\/data\/within';/);
  assert.match(hooks, /const welcome = makeWelcome\(\{\n {2}read: loadWelcomeMark,\n {2}save: saveWelcomeMark,\n {2}within,\n/);
  assert.equal([...hooks.matchAll(/makeWelcome\(/g)].length, 1);
  assert.match(hooks, /useEffect\(\(\) => \{ welcome\.read\(\); \}, \[\]\);\n {2}return useSyncExternalStore\(welcome\.watch, welcome\.get, welcome\.get\);/);
  assert.match(hooks, /export const finishWelcome = \(\) => welcome\.done\(\);/);
  const screen = read('../src/welcome/welcome-screen.tsx');
  // Since step 68: every way on from the setup — «Эхлэх» once the country is written or said not to be, «Алгасах» — is
  // `open`, the one place the screen goes on (finishWelcome).
  assert.equal([...screen.matchAll(/finishWelcome\(\)/g)].length, 1);
  assert.match(screen, /const open = \(\) => \{ keep\(\{ step: 'points', country: HOME_COUNTRY \}\); finishWelcome\(\); \};/);
  assert.match(screen, /<MainButton label=\{failed \? t\('setupGoOn'\) : t\('onboardDone'\)\} busy=\{saving\} onPress=\{start\} \/>/);
  assert.match(screen, /<SideButton wide quiet label=\{t\('onboardSkip'\)\} disabled=\{saving\} onPress=\{open\} \/>/);
  assert.match(screen, /\{WELCOME_POINTS\.map\(\(point, i\) => \(/);
  assert.match(screen, /const title = step === 'points' \? t\('onboardWelcome'\) : step === 'language' \? t\('setupLangTitle'\) : t\('setupCountryTitle'\);/);
  assert.match(screen, /\{t\(point\.title\)\}[\s\S]*\{t\(point\.body\)\}/);
  // The figure beside a line is not read out: the line's own words are.
  assert.match(screen, /<Text style=\{s\.figure\} accessibilityElementsHidden importantForAccessibility="no" aria-hidden>\{point\.n\}<\/Text>/);
  // The route draws that screen and nothing else.
  assert.match(read('../src/app/welcome.tsx'), /import WelcomeScreen from '\.\.\/welcome\/welcome-screen';[\s\S]*return <WelcomeScreen \/>;/);
});
