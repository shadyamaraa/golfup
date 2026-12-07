// V2 works out no handicap of its own (the owner's decision, 2026-12-07 —
// docs/handicap-terms.md). A Handicap Index® is the one GHIN® gives; a member
// with no GHIN® number gets an «HCP» that an admin enters. V1's calculation
// still lives in the shared package, for V1: nothing in this app reaches for
// it, or for the number V1 stores from it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
// V1's own index and what it is worked out from (packages/core/src/handicap.js).
const CALCULATORS = ['handicapIndex', 'scoreDifferential', 'roundFromGame', 'roundFromTournament'];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.(ts|tsx|js)$/.test(e.name) ? [path] : [];
  });
}

/** What a file takes from the shared handicap module, by name. */
export function takenFromHandicap(code: string): string[] {
  const names: string[] = [];
  const re = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"]@ubgolf\/core\/handicap['"]/g;
  for (let m = re.exec(code); m; m = re.exec(code)) {
    names.push(...m[1].split(',').map(n => n.trim().split(/\s+as\s+/)[0].replace(/^type\s+/, '')).filter(Boolean));
  }
  if (/import\s*\*\s*as\s+\w+\s*from\s*['"]@ubgolf\/core\/handicap['"]/.test(code)) names.push('*');
  return names;
}

test('the check itself reads an import', () => {
  assert.deepEqual(takenFromHandicap("import { courseHandicap, handicapIndex as hi } from '@ubgolf/core/handicap';"), ['courseHandicap', 'handicapIndex']);
  assert.deepEqual(takenFromHandicap("import * as h from '@ubgolf/core/handicap';"), ['*']);
  assert.deepEqual(takenFromHandicap("import { ghinDigits } from '@ubgolf/core/ghin';"), []);
});

test('the app works out no handicap of its own', () => {
  const files = sources(SRC);
  assert.ok(files.length > 10, 'the app\'s sources were found');
  for (const file of files) {
    const code = readFileSync(file, 'utf8');
    const taken = takenFromHandicap(code).filter(n => n === '*' || CALCULATORS.includes(n));
    assert.deepEqual(taken, [], `${file} takes V1's handicap calculation`);
    // users/{id}/hcpIndex is what V1 stores from that calculation: not read, not written.
    assert.equal(/\bhcpIndex\b/.test(code), false, `${file} uses V1's own index (hcpIndex)`);
  }
});
