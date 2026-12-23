// The course map, as far as it can be said without a screen: which courses
// have one, who is shown its buttons, and the address one hole opens at.
// The map is not part of either app: one page for every course, in its own
// repository and on its own site (docs/course-map.md). Mt. Bogd is drawn
// from its drone survey, another course as a plan of its shapes; the tees,
// the distances and the marking of shots are the same page's for all.
// V1 opens it in a frame over its scorer (src/course-map.js), the V2 mobile
// app in a frame of its own inside the app
// (apps/mobile/src/score/hole-map-frame); both ask this file where.

import { resolveCourse, physicalHole } from './courses.js';

// Who is shown the buttons: 'all' — every member who is scoring (since
// 2026-11-30; it was the admins' trial before), 'admin' — admins only,
// 'off' — no one. What is still open on the map's side is in
// docs/course-map.md («Open to everyone — what is still open»).
export const COURSE_MAP_STAGE = 'all';

// Course key (courses.js) → the address of its map. A course without an
// entry has no map, and its games show no buttons. Mt. Bogd is what the
// map's page opens by itself; any other course is named to it by its key
// here, `?course=<key>`, once its data is on the map's site
// (courses/<key>/ there). To add a course is that data and one line here.
// `terrain`: its ground has been measured, so it is shown in 3D as well; a
// course without is 2D only (the owner's word of 2026-12-22).
const MAP_SITE = 'https://course.ubgolf.club/';
const COURSE_MAPS = {
  sky: { url: MAP_SITE, terrain: true },
  forestlegacy: { url: `${MAP_SITE}?course=forestlegacy`, terrain: false },
  forestclassic: { url: `${MAP_SITE}?course=forestclassic`, terrain: false },
};

/** Who sees the course map: 'off', 'admin' (the trial) or 'all'. */
export function courseMapVisibleTo(stage, user) {
  if (!user) return false;
  if (stage === 'all') return true;
  return stage === 'admin' && user.role === 'admin';
}

/** Where the map of a game's course is served, or null for a course that has none. */
export function courseMapBase(game) {
  return COURSE_MAPS[resolveCourse(game?.location)?.key]?.url || null;
}

/** Whether the map of a game's course has a 3D view; false for a course with no map. */
export function courseMapHas3d(game) {
  return COURSE_MAPS[resolveCourse(game?.location)?.key]?.terrain === true;
}

/**
 * The map's address for one hole of a game, or null when the course has no
 * map. `hole` is the scorer's hole (1..9 on a back nine); the map is asked
 * for the hole on the ground. `view` is '2d' or '3d'; null for '3d' on a
 * course whose map is 2D only.
 */
export function courseMapUrl(game, hole, view, base = courseMapBase(game)) {
  const n = physicalHole(game, Number(hole));
  if (!base || !Number.isInteger(n) || n < 1 || n > 18) return null;
  if (view === '3d' && COURSE_MAPS[resolveCourse(game?.location)?.key]?.terrain === false) return null;
  let url;
  try { url = new URL(base); } catch (_) { return null; }
  url.searchParams.set('hole', n);
  url.searchParams.set('view', view === '3d' ? '3d' : '2d');
  return url.href;
}

/**
 * The colour of the tee a game was set up on, as the map names its tees
 * (`tee_<colour>` in its holes): `black`, `blue`, `white`, `yellow`, `red`.
 * A game keeps its tee as a key of the course list (courses.js): a women's
 * rating of a colour (`blueLadies`, `red`) and the men's Red (`redMen`)
 * stand on the same tee box as the colour; the list's Gold is the map's
 * yellow box (the owner's word of 2026-12-20). A tee named by no colour
 * («Regular», «Senior»), or none: null. The V2 app asks the map for this
 * tee (the owner's word of 2026-12-20: the tee chosen when the game was
 * made is to be the map's); V1's frame does not, so far.
 */
export function courseMapTee(game) {
  const key = String(game?.course?.tee ?? game?.tee ?? '');
  const colour = key.replace(/(Ladies|Men)$/, '');
  if (colour === 'gold') return 'yellow';
  return ['black', 'blue', 'white', 'red'].includes(colour) ? colour : null;
}

/** A map's address with the tee to measure from; the address as it was with no tee or no address. */
export function withMapTee(url, tee) {
  if (!url || !tee) return url;
  try { const u = new URL(url); u.searchParams.set('tee', tee); return u.href; } catch (_) { return url; }
}

/**
 * The map's address for one hole of a tournament, or null when its course has
 * no map. A tournament names its course by `course`, or else by `venue`, as
 * its pars are read (strokeplay.js: tnPars); `hole` is already the hole on the
 * ground, 1..18 (a flight's own order and a match's hole list both say it so).
 * null for '3d' on a course whose map is 2D only.
 */
export function tnCourseMapUrl(tn, hole, view) {
  const key = resolveCourse(tn?.course)?.key || resolveCourse(tn?.venue)?.key;
  const map = (key && COURSE_MAPS[key]) || null;
  if (view === '3d' && !map?.terrain) return null;
  return courseMapUrl(null, hole, view, map?.url || null);
}
