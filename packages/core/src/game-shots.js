// A player's shots on a hole, marked on the course map (the owner's word of
// 2026-12-22: a player who enters only their own score marks each shot on
// the hole's map, the shots are kept, and the hole's strokes are how many
// there are).
//
// A shot is the spot it was played FROM, as [lon, lat]: the tee shot's is
// the tee, a putt's is on the green. A hole's list is in order, at most
// MAX_STROKES long. It is kept on the game beside the scores:
//   games/{id}/shots/{playerId}/{hole} = [[lon, lat], ...]
// `hole` is the scorer's hole, as for scores (1..9 on a back nine); the map
// is asked for the hole on the ground (physicalHole).
//
// The map page (golfup-course-map, index.html?mark, mark.js) is opened with
// the hole's list and answers with a new one in a message:
//   { type: 'ubgolf-shots', v: 1, hole: <hole on the ground>, shots: [[lon, lat], ...] }
// It is another site, so whatever comes in is read here before it is kept.

import { MAX_STROKES } from './game-card.js';
import { physicalHole } from './courses.js';
import { courseMapUrl } from './course-map.js';

/** A spot on the earth: two finite numbers, longitude first, six places kept. */
function spot(p) {
  if (!Array.isArray(p) && !(p && typeof p === 'object')) return null;
  const [lon, lat] = Array.isArray(p) ? p : [p[0], p[1]];
  if (typeof lon !== 'number' || typeof lat !== 'number' || !Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  if (Math.abs(lon) > 180 || Math.abs(lat) > 90) return null;
  return [Math.round(lon * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6];
}

/**
 * A hole's shots as read: a list of spots, in order, at most MAX_STROKES.
 * The database hands a list back as an object when it has a gap: read in key
 * order. Anything that is no spot is left out; null when nothing is left.
 * @returns {number[][] | null}
 */
export function soundShots(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const items = Array.isArray(raw) ? raw : Object.keys(raw).sort((a, b) => Number(a) - Number(b)).map(k => raw[k]);
  const out = items.map(spot).filter(Boolean).slice(0, MAX_STROKES);
  return out.length ? out : null;
}

/**
 * A game's `shots` as read: { [playerId]: { [hole]: spots } }, holes 1..18
 * only, players and holes with nothing left out. null when none is left.
 */
export function soundShotsRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const [pid, holes] of Object.entries(raw)) {
    if (!pid || !holes || typeof holes !== 'object') continue;
    const keys = Array.isArray(holes) ? holes.map((_, i) => String(i)) : Object.keys(holes);
    const mine = {};
    for (const k of keys) {
      const n = Number(k);
      if (!Number.isInteger(n) || n < 1 || n > 18) continue;
      const list = soundShots(holes[k]);
      if (list) mine[n] = list;
    }
    if (Object.keys(mine).length) out[pid] = mine;
  }
  return Object.keys(out).length ? out : null;
}

/** One player's shots on one scorer's hole, as read, or [] when none. */
export function shotsOf(game, playerId, hole) {
  return soundShotsRecord(game?.shots)?.[playerId]?.[hole] ?? [];
}

/** The list as the map's address carries it: «lon,lat;lon,lat». */
export function shotsParam(list) {
  return (list || []).map(spot).filter(Boolean).slice(0, MAX_STROKES).map(p => `${p[0]},${p[1]}`).join(';');
}

/**
 * The map's address for marking one player's shots on a scorer's hole, or
 * null when the course has no map: the hole's map with `mark` and the shots
 * kept so far.
 */
export function shotsMapUrl(game, hole, list, view = '2d') {
  const base = courseMapUrl(game, hole, view);
  if (!base) return null;
  const url = new URL(base);
  url.searchParams.set('mark', '1');
  const param = shotsParam(list);
  if (param) url.searchParams.set('shots', param);
  return url.href;
}

/**
 * What the map page sent, read for one scorer's hole of one game: the shots
 * to keep, or null when it is not the map's answer for that hole (another
 * message, another hole, a list that is no list). A string is read as JSON.
 * An empty list is an answer: the player took every shot off.
 * @returns {number[][] | null}
 */
export function readShotsMessage(data, game, hole) {
  let msg = data;
  if (typeof data === 'string') {
    if (data.length > 20000) return null;
    try { msg = JSON.parse(data); } catch (_) { return null; }
  }
  if (!msg || typeof msg !== 'object' || msg.type !== 'ubgolf-shots' || msg.v !== 1) return null;
  if (msg.hole !== physicalHole(game, Number(hole))) return null;
  if (!Array.isArray(msg.shots) || msg.shots.length > MAX_STROKES) return null;
  const list = msg.shots.map(spot);
  if (list.some(p => !p)) return null;
  return list;
}

/**
 * Whether the ball was in the hole when the map sent these shots («Holed»):
 * only then are they the hole's strokes. `holed: false` comes with each shot
 * as it is marked; a map page from before that button sent the list once, at
 * the end, and says nothing.
 */
export function shotsHoled(data) {
  let msg = data;
  if (typeof data === 'string') { try { msg = JSON.parse(data); } catch (_) { return false; } }
  return msg?.type === 'ubgolf-shots' && msg.holed !== false;
}

/** The hole's strokes the shots make: how many there are, or null for none. */
export const strokesOfShots = (list) => (Array.isArray(list) && list.length ? Math.min(list.length, MAX_STROKES) : null);
