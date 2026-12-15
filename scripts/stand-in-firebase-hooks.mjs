// Module hooks for a test that runs V1's own store over a database kept in
// the test's process (scripts/stand-in-firebase.mjs). A test registers them
// with node:module's register() before it loads anything of V1's:
//
//   register('./stand-in-firebase-hooks.mjs', import.meta.url);
//
// From then on every module that asks for one of the three Firebase packages
// V1's store uses is handed the stand-in, whoever asks, and no other part of
// Firebase can be loaded in that process at all — not by name, and not by a
// path that ends up in its folder. V1's store is started only in a process
// where that holds (the test checks STAND_IN first), because the settings
// it is built with are the club's real ones.

const STAND_IN = new URL('./stand-in-firebase.mjs', import.meta.url).href;
const REPLACED = new Set(['firebase/app', 'firebase/database', 'firebase/auth']);
const FIREBASE = /^(@firebase\/|firebase($|\/)|firebase-admin($|\/))/;
const ITS_FOLDER = /\/node_modules\/(@firebase|firebase|firebase-admin)\//;

const no = (what) => new Error(`${what} is not loaded in a test that runs V1's store: only scripts/stand-in-firebase.mjs is`);

export async function resolve(specifier, context, nextResolve) {
  if (REPLACED.has(specifier)) return { url: STAND_IN, shortCircuit: true };
  if (FIREBASE.test(specifier)) throw no(`"${specifier}"`);
  const found = await nextResolve(specifier, context);
  if (ITS_FOLDER.test(found.url)) throw no(found.url);
  return found;
}
