// «Pin»: the day's hole locations on a course's map, worked out apart from
// any screen.
//
// A person stands at the hole with a phone and the console takes the
// phone's position; nothing is refused for being coarse or far (owner's
// decision, 2026-12-16): the position asked for is the most exact the
// phone gives, the fixes that arrive while it is measured are averaged by
// their accuracy, and what was stored is shown, accuracy and all, so that
// a poor one is seen and taken again.
//
// One record per hole and day, at coursePins/{course}/{day}/{hole}:
//   { lat, lon, at, by, acc?, n? }
// (database.rules.json: anyone may read it, as the map has no sign-in, and
// an admin alone may write it). The map, a site of its own, reads the day
// that is today on Ulaanbaatar's clock each time it opens, and draws the
// flag and the distance to it there. `course` is the course's key in
// packages/core/src/courses.js; only a course with a map has pins.

/** The courses that have a map, by key, with the map's address. */
export const PIN_COURSES = [{ key: 'sky', name: 'Mt. Bogd Golf Club', map: 'https://course.ubgolf.club/' }] as const;
export const HOLES = Array.from({ length: 18 }, (_, i) => i + 1);
/** How long the phone's position is measured for one pin. */
export const SAMPLE_MS = 10_000;
/** The most fixes one measurement keeps (a phone gives about one a second). */
export const MOST_FIXES = 600;

const UB_MS = 8 * 3600_000;
/** The day it is at a moment, on Ulaanbaatar's clock: «2026-12-16». */
export const dayUB = (ms: number) => new Date(ms + UB_MS).toISOString().slice(0, 10);

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** A day as the node names it, where the calendar has it; null for anything else. */
export function pinDay(written: unknown): string | null {
  if (typeof written !== 'string') return null;
  const m = DAY.exec(written);
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === written ? written : null;
}

/** One position as the phone gives it: degrees, and the accuracy in metres (null where it gives none). */
export type Fix = { lat: number; lon: number; acc: number | null };
/** A pin as it is stored. */
export type Pin = { lat: number; lon: number; at: number; by: string; acc: number | null; n: number | null };

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const own = (raw: unknown, key: string): unknown =>
  (raw !== null && typeof raw === 'object' && Object.hasOwn(raw, key) ? (raw as Record<string, unknown>)[key] : undefined);

/** A position the Earth has, or null. */
export function fixOf(lat: unknown, lon: unknown, acc: unknown): Fix | null {
  const la = num(lat), lo = num(lon), a = num(acc);
  if (la === null || lo === null || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  return { lat: la, lon: lo, acc: a !== null && a >= 0 ? a : null };
}

/**
 * The fixes of one measurement as one position: their mean, each weighed by
 * 1 / accuracy² (a fix that says ±3 m counts nine times one that says ±9 m;
 * one that gives no accuracy counts as ±50 m, and none finer than ±1 m, so
 * that a single boastful fix cannot carry it). The accuracy said is the
 * middle one of the fixes. null where there is none.
 */
export function averageFixes(fixes: readonly Fix[]): (Fix & { n: number }) | null {
  const list = fixes.slice(-MOST_FIXES);
  if (!list.length) return null;
  let w = 0, lat = 0, lon = 0;
  for (const f of list) {
    const k = 1 / Math.max(1, f.acc ?? 50) ** 2;
    w += k; lat += f.lat * k; lon += f.lon * k;
  }
  const accs = list.map(f => f.acc).filter((a): a is number => a !== null).sort((a, b) => a - b);
  return { lat: lat / w, lon: lon / w, acc: accs.length ? accs[accs.length >> 1] : null, n: list.length };
}

const round = (v: number, places: number) => Math.round(v * 10 ** places) / 10 ** places;

/** What a measurement stores: the position to about a centimetre, when, by whom, and how good it was. */
export function pinRecord(fix: Fix & { n?: number }, by: string, at: number): Record<string, number | string> {
  const out: Record<string, number | string> = { lat: round(fix.lat, 7), lon: round(fix.lon, 7), at, by };
  if (fix.acc !== null) out.acc = Math.min(100_000, round(fix.acc, 1));
  if (fix.n !== undefined && fix.n >= 1) out.n = Math.min(10_000, Math.floor(fix.n));
  return out;
}

/** A day's node as the database has it, read soundly: the holes 1 … 18 that hold a position. */
export function pinsOf(raw: unknown): Map<number, Pin> {
  const out = new Map<number, Pin>();
  for (const hole of HOLES) {
    const r = own(raw, String(hole));
    const fix = fixOf(own(r, 'lat'), own(r, 'lon'), own(r, 'acc'));
    if (!fix) continue;
    const by = own(r, 'by'), n = num(own(r, 'n'));
    out.set(hole, { ...fix, at: num(own(r, 'at')) ?? 0, by: typeof by === 'string' ? by.slice(0, 64) : '', n: n !== null && n >= 1 ? Math.floor(n) : null });
  }
  return out;
}

/** Metres between two positions (the short distances of a course). */
export function metres(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const kx = 111_320 * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180), ky = 110_574;
  return Math.hypot((a.lon - b.lon) * kx, (a.lat - b.lat) * ky);
}

/** The map's address for a hole. */
export const mapUrl = (course: string, hole: number) => {
  const c = PIN_COURSES.find(x => x.key === course);
  return c ? `${c.map}?hole=${hole}` : null;
};
