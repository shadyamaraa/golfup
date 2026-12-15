// V2 works out no handicap of its own (the owner's decision, 2026-12-07 —
// docs/handicap-terms.md). A Handicap Index® is the one GHIN® gives; a member
// with no GHIN® number gets an «HCP» that an admin enters. V1's calculation
// still lives in the shared package, for V1 (packages/core/src/handicap.js):
// nothing this app loads reaches it — not directly, and not through another
// shared module — and nothing here touches the number V1 stores from it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const CORE = fileURLToPath(new URL('../../../packages/core/src/', import.meta.url));
// V1's own index and what it is worked out from.
const CALCULATION = 'handicap.js';
const CALCULATORS = ['handicapIndex', 'scoreDifferential', 'roundFromGame', 'roundFromTournament'];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.(ts|tsx|js)$/.test(e.name) ? [path] : [];
  });
}

/** Every module a file names: `import … from`, `export … from`, `import('…')`, a bare `import '…'`. */
export function importsOf(code: string): string[] {
  const out: string[] = [];
  const re = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"\n]+)\1/g;
  for (let m = re.exec(code); m; m = re.exec(code)) out.push(m[2]);
  return out;
}

/**
 * The shared modules the app loads — the ones its own files name, and the
 * ones those import in turn: { 'game-list.js' → who first named it }.
 */
export function coreReached(appFiles: string[] = sources(SRC), read = (path: string) => readFileSync(path, 'utf8')): Map<string, string> {
  const reached = new Map<string, string>();
  const queue: string[] = [];
  const visit = (name: string, from: string) => { if (!reached.has(name)) { reached.set(name, from); queue.push(name); } };
  for (const file of appFiles) {
    for (const spec of importsOf(read(file))) {
      const m = /^@ubgolf\/core\/(.+)$/.exec(spec);
      if (m) visit(`${m[1]}.js`, file);
    }
  }
  while (queue.length) {
    const name = queue.shift()!;
    for (const spec of importsOf(read(join(CORE, name)))) {
      if (spec.startsWith('./') && spec.endsWith('.js')) visit(spec.slice(2), name);
    }
  }
  return reached;
}

test('the check itself reads every kind of import', () => {
  assert.deepEqual(
    importsOf("import { a, b as c } from '@ubgolf/core/ghin';\nexport { d } from \"./strokes.js\";\nexport * from './x.js';\nconst m = await import('./lazy.js');\nimport './side-effect.js';\nimport type { T } from '../data/games.ts';"),
    ['@ubgolf/core/ghin', './strokes.js', './x.js', './lazy.js', './side-effect.js', '../data/games.ts'],
  );
});

test('the check itself follows a shared module to the ones it imports', () => {
  const files: Record<string, string> = {
    'screen.tsx': "import { x } from '@ubgolf/core/formats';",
    [join(CORE, 'formats.js')]: "import { y } from './scoring.js';",
    [join(CORE, 'scoring.js')]: `export { z } from './${CALCULATION}';`,
    [join(CORE, CALCULATION)]: '',
  };
  const reached = coreReached(['screen.tsx'], path => files[path]);
  assert.deepEqual([...reached], [['formats.js', 'screen.tsx'], ['scoring.js', 'formats.js'], [CALCULATION, 'scoring.js']]);
});

test('nothing the app loads from the shared package brings V1\'s handicap calculation along', () => {
  const reached = coreReached();
  assert.ok(reached.size >= 5, 'the shared modules the app uses were found');
  assert.equal(reached.has(CALCULATION), false, `${CALCULATION} is loaded through ${reached.get(CALCULATION)}`);
  // …and the calculation has not moved into a module the app does load.
  for (const name of reached.keys()) {
    const code = readFileSync(join(CORE, name), 'utf8');
    for (const fn of CALCULATORS) {
      assert.equal(new RegExp(`export\\s+(?:async\\s+)?(?:function|const|let|var)\\s+${fn}\\b`).test(code), false, `${name} holds V1's ${fn}`);
    }
  }
});

test('the app does not use the number V1 stores from its own calculation', () => {
  const files = sources(SRC);
  assert.ok(files.length > 10, 'the app\'s sources were found');
  for (const file of files) {
    // users/{id}/hcpIndex: not read, not written.
    assert.equal(/\bhcpIndex\b/.test(readFileSync(file, 'utf8')), false, `${file} uses V1's own index (hcpIndex)`);
  }
});

test('the app does not feed V1\'s calculation: a card finished here makes no round record', () => {
  // V1's scorer turns a finished card of a member with a GHIN® number into
  // rounds/{ghinNumber}/{gameId}, which its index is worked out from. Score
  // entry here writes the strokes and nothing of that (decision card,
  // 2026-12-07: unanswered then, built on this side of it).
  const files = sources(SRC);
  for (const file of files) {
    assert.equal(/(['"`])rounds\//.test(readFileSync(file, 'utf8')), false, `${file} names the rounds/ records`);
  }
  // The check sees a database path however it is quoted.
  for (const code of ["ref(db, 'rounds/' + ghin)", 'ref(db, `rounds/${ghin}/${id}`)', 'ref(db, "rounds/x")']) {
    assert.equal(/(['"`])rounds\//.test(code), true, code);
  }
});
