// 21b · Танилцуулга — the welcome a phone shows once, apart from any screen
// and from the phone itself: what the phone's kept mark says, which of the
// app's doors is open, the three things the welcome tells, and the keeping
// of the mark.
//
// V1 tells the same three things one at a time, in a card over its home
// page, the first time a member is signed in on a browser (src/app.js:
// maybeShowOnboarding, showOnboarding; the browser's mark is
// `golfup_onboarded`). The design makes one screen of them, with one button;
// the first-run setup (step 68) puts the language and the country after it.
//
// Kept as V1 has them: the words; once for a phone, whoever signs in on it
// afterwards; anything kept under the mark says it was seen; the mark is
// kept when the member goes on, not when the welcome is shown, so a welcome
// the app was closed on is shown again.
//
// Where the rules here are not V1's:
//   1. The welcome is a screen between the sign-in and the tabs: nothing of
//      the app is behind it, and nothing is read for it. V1 lays it over a
//      home page that is already there.
//   2. Since step 68 the welcome is the first of three steps (language,
//      country: setup-model.ts); «Алгасах» on the later two opens the app.
//   3. A phone that cannot say whether it has shown the welcome — its store
//      cannot be read, or does not answer in two seconds — is taken as one
//      that has. The app opens rather than wait, and a member is not shown
//      the welcome at every start by a phone that keeps nothing.
//   4. V1 holds its welcome back while a member's own details are still to
//      be filled in (its form comes first). The app has no such step yet,
//      so the welcome waits for nothing.
//
// Pure but for makeWelcome's `io`: nothing here reads a clock or a phone by
// itself.
import type { Key } from '../i18n';

/** What is known of the phone's mark: not read yet, never shown, shown. */
export type Welcomed = 'unread' | 'new' | 'seen';

/**
 * What the root shows:
 *   'wait'     nothing yet (the splash stays)
 *   'sign-in'  nobody is signed in
 *   'welcome'  a member is signed in on a phone that has not shown the welcome
 *   'app'      the tabs, and every screen over them
 */
export type Door = 'wait' | 'sign-in' | 'welcome' | 'app';

/** How long the phone is given to say what it kept. */
export const READ_WITHIN_MS = 2000;

/** What the phone kept says the welcome was shown: anything kept at all, as V1 reads its own mark. */
export const seenOf = (kept: unknown): boolean => typeof kept === 'string' && kept !== '';

/** Which door is open for a session and what is known of the mark. Whoever is signed out needs no mark. */
export function doorOf(state: 'loading' | 'signed-out' | 'signed-in', welcomed: Welcomed): Door {
  if (state === 'signed-out') return 'sign-in';
  if (state !== 'signed-in' || welcomed === 'unread') return 'wait';
  return welcomed === 'new' ? 'welcome' : 'app';
}

/** The three things the welcome tells, in order: the figure drawn beside each, and its words. */
export const WELCOME_POINTS: readonly { n: string; title: Key; body: Key }[] = [
  { n: '1', title: 'onboardStep1Title', body: 'onboardStep1Body' },
  { n: '2', title: 'onboardStep2Title', body: 'onboardStep2Body' },
  { n: '3', title: 'onboardStep3Title', body: 'onboardStep3Body' },
];

/** Everything the keeping of the mark is done through. */
export type WelcomeIo = {
  /** What the phone kept under the mark, null for nothing; rejects where it cannot say. */
  read: () => Promise<unknown>;
  /** Keeps the mark on the phone; rejects where it cannot. */
  save: () => Promise<unknown>;
  /** A promise's answer, or a refusal where none came in `ms`. */
  within: <T>(ms: number, promise: Promise<T>) => Promise<T>;
  warn: (why: unknown) => void;
};

/**
 * The phone's mark for one run of the app: read once, and from then on what
 * the app goes by. `read()` asks the phone — once, however often it is
 * called; `done()` is the member going on from the welcome: the app opens at
 * once, and the mark is kept behind it, once. A mark that cannot be kept is
 * only warned of: the welcome is then shown once more, at the next start.
 */
export function makeWelcome(io: WelcomeIo) {
  let welcomed: Welcomed = 'unread';
  let asked = false;
  const watchers = new Set<() => void>();
  // Called only with what is not known yet: every call is a change, and everybody watching is told of it —
  // those watching as it is made, not one who starts watching while the others are told.
  const set = (next: Welcomed) => {
    welcomed = next;
    for (const cb of [...watchers]) cb();
  };

  return {
    get: (): Welcomed => welcomed,
    watch(cb: () => void) {
      watchers.add(cb);
      return () => { watchers.delete(cb); };
    },
    /** Never rejects. */
    async read(): Promise<void> {
      if (asked) return;
      asked = true;
      let next: Welcomed = 'seen';
      try {
        // A phone's refusal may come as a throw where a promise was expected: either way it is caught here.
        next = seenOf(await io.within(READ_WITHIN_MS, io.read() as Promise<unknown>)) ? 'seen' : 'new';
      } catch (e) {
        io.warn(e);
      }
      // The member went on meanwhile, or this is a second answer: what is known stays.
      if (welcomed === 'unread') set(next);
    },
    done(): void {
      // A second press — the welcome is on its way out — keeps nothing twice.
      if (welcomed === 'seen') return;
      asked = true;
      set('seen');
      try {
        Promise.resolve(io.save()).catch(io.warn);
      } catch (e) {
        io.warn(e);
      }
    },
  };
}
