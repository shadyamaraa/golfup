// The phone's welcome mark for the app as it runs: the one keeping of it
// (welcome-model.ts: makeWelcome) tied to the phone's store, and the hooks
// the root and the welcome screen read it through.
import { useEffect, useSyncExternalStore } from 'react';
import { loadWelcomeMark, saveWelcomeMark } from '../data/welcome';
import { within } from '../data/within';
import { makeWelcome, type Welcomed } from './welcome-model';

const welcome = makeWelcome({
  read: loadWelcomeMark,
  save: saveWelcomeMark,
  within,
  warn: (e) => console.warn('welcome:', (e as { message?: unknown } | null)?.message || e),
});

/** What is known of the phone's mark, asked of the phone when the app starts. */
export function useWelcomed(): Welcomed {
  useEffect(() => { welcome.read(); }, []);
  return useSyncExternalStore(welcome.watch, welcome.get, welcome.get);
}

/** The member goes on from the welcome: the app opens, and the phone keeps the mark. */
export const finishWelcome = () => welcome.done();
