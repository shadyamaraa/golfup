// «Газрын зураг»: the course map's switches, as V1's admin page keeps them
// (src/course-map.js: courseMapSettings, courseMapSwitchRecord and the
// tab's rows), worked out apart from any screen.
//
// The map is a site of its own and takes nothing from the console: each
// time it opens it reads the node settings/courseMap, which anyone may read
// and an admin alone may write (database.rules.json). Four switches stand
// there, each true or false:
//   ballView    the ball view on a green: it measures the height from the
//               ball and offers a distance;
//   plays       the «plays …» distances that count the height in, and the
//               height profile of the shot;
//   greenSlope  the picture of a green's slope (the Green button);
//   zoomLock    the map held at 1:550, so that a green is never shown
//               larger than the Rules allow (1:480).
// The Rules of Golf (Rule 4.3) forbid the first two in a round, and the
// slope picture where it can be enlarged past that scale: an admin switches
// them before a competition and back after it.
//
// The record is V1's, one for one, because the map and the database rules
// know no other: a flip changes ONE switch of the node as the server holds
// it, leaves the others as they are there (one the node does not have yet
// at its default, which is how the map behaved before there were
// switches), and says when and by whom.
import type { Lang } from '../i18n.ts';
import { dayRange } from './days.ts';

/** The switches, in the order the page lists them. */
export const SWITCHES = ['ballView', 'plays', 'greenSlope', 'zoomLock'] as const;
export type SwitchKey = (typeof SWITCHES)[number];
export type Switches = Record<SwitchKey, boolean>;
/** The node as a flip writes it. */
export type SwitchRecord = Switches & { updatedAt: number; updatedBy: string };

/** How the map behaves where the node says nothing: as it did before there were switches. */
export const DEFAULTS: Readonly<Switches> = Object.freeze({ ballView: true, plays: true, greenSlope: true, zoomLock: false });
/** The longest name of who changed it the database keeps. */
export const MOST_BY = 64;

const isSwitch = (key: unknown): key is SwitchKey => (SWITCHES as readonly unknown[]).includes(key);
const own = (raw: unknown, key: string): unknown =>
  (raw !== null && typeof raw === 'object' && Object.hasOwn(raw, key) ? (raw as Record<string, unknown>)[key] : undefined);

/** The switches as the map reads them: the four, true or false only, the default for anything else. */
export function switchesOf(raw: unknown): Switches {
  const out: Switches = { ...DEFAULTS };
  for (const key of SWITCHES) {
    const v = own(raw, key);
    if (typeof v === 'boolean') out[key] = v;
  }
  return out;
}

/**
 * What a flip of one switch makes of the node as the server holds it
 * (`current`): that switch as asked, the others as they are there, when and
 * by whom. It is for a transaction (src/data/course-map.ts), never for the
 * page's own copy: two admins with the page open would otherwise undo each
 * other's flips. A key that is no switch changes none.
 */
export function switchRecord(current: unknown, key: SwitchKey, value: boolean, by: string, now: number): SwitchRecord {
  const next = switchesOf(current);
  if (isSwitch(key)) next[key] = value === true;
  return { ...next, updatedAt: now, updatedBy: String(by || '').slice(0, MOST_BY) };
}

/**
 * Is this switch's state within the Rules in a round, given all four: a
 * feature that is off, the lock that is on, and the slope picture either
 * off or shown under the lock.
 */
export function withinRules(key: SwitchKey, s: Switches): boolean {
  switch (key) {
    case 'ballView': return !s.ballView;
    case 'plays': return !s.plays;
    case 'greenSlope': return !s.greenSlope || s.zoomLock;
    case 'zoomLock': return s.zoomLock;
  }
}

const UB_MS = 8 * 3600_000;
/** The last moment that is worded: the end of the year 9999 by Ulaanbaatar's clock. */
export const LAST_MOMENT = Date.UTC(10000, 0, 1) - UB_MS - 1;

/** When the node says it was last changed; null where it does not say, or says no moment. */
export function changedAt(raw: unknown): number | null {
  const at = own(raw, 'updatedAt');
  return typeof at === 'number' && at > 0 && at <= LAST_MOMENT ? at : null;
}

/**
 * A moment as its day and time by Ulaanbaatar's clock, wherever the browser
 * is: «12-р сарын 15, 10:02», "Dec 15, 10:02", and the year with a day of
 * another year than `now`'s.
 */
export function momentWords(at: number, now: number, lang: Lang): string {
  const then = new Date(at + UB_MS).toISOString();
  const year = Number(new Date(now + UB_MS).toISOString().slice(0, 4));
  return `${dayRange(then.slice(0, 10), null, year, lang)}, ${then.slice(11, 16)}`;
}
