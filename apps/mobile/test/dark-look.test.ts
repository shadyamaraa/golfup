// The dark look (step 97). Styles are made once, from the colours the phone's
// setting chose (src/theme/tokens.ts), so what keeps it right is which name a
// screen uses: `tile` for a surface, `navyInk` for navy words, icons and
// outlines on a surface, `white` and `navy` only on the navy header and its
// chips. A picture made to share keeps the light look.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = new URL('../src/', import.meta.url).pathname;
const files = (dir: string): string[] => readdirSync(dir).flatMap(n => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
});
const rel = (p: string) => p.slice(SRC.length);
// What sits on navy, or is a picture: white chips there stay white.
const ON_NAVY = new Set(['theme/tokens.ts', 'ui/tab-bar.tsx', 'ui/brand-bar.tsx', 'play/results-picture.tsx',
  'home/hero-roster.tsx', 'home/home-tournaments-view.tsx', 'home/home-banner.tsx']);

test('a surface is a tile, not white, outside what sits on navy', () => {
  const white = files(SRC).filter(p => !ON_NAVY.has(rel(p))).flatMap(p => readFileSync(p, 'utf8').split('\n')
    .filter(l => l.includes('backgroundColor: color.white')).map(l => `${rel(p)}: ${l.trim().slice(0, 60)}`));
  // The two white chips on navy headers: the home hero's button and a player card's initials.
  assert.deepEqual(white.map(w => w.split(':')[0]).sort(), ['app/(tabs)/index.tsx', 'play/player-card-screen.tsx']);
});

test('the dark look has every colour the light one has, and the picture keeps the light one', () => {
  const tokens = readFileSync(join(SRC, 'theme/tokens.ts'), 'utf8');
  const keys = (block: string) => [...block.matchAll(/^\s+(\w+): '#/gm)].map(m => m[1]).sort();
  const light = tokens.slice(tokens.indexOf('export const lightColor'), tokens.indexOf('};', tokens.indexOf('export const lightColor')));
  const dark = tokens.slice(tokens.indexOf('const darkColor'), tokens.indexOf('};', tokens.indexOf('const darkColor')));
  assert.ok(keys(light).length >= 18);
  assert.deepEqual(keys(dark), keys(light));
  assert.match(readFileSync(join(SRC, 'play/results-picture.tsx'), 'utf8'), /import \{ lightColor as color, font \} from '\.\.\/theme\/tokens';/);
  // The phone's own setting reaches the app (app.json), on Android through expo-system-ui.
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.equal(app.expo.userInterfaceStyle, 'automatic');
});
