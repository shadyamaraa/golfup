// A member's own page, apart from any screen: who the member is as the page
// reads them, and the six figures it counts — the games they are in, the
// ones they made and the ones they were invited to, who follows them, whom
// they follow, and the circles they are in.
//
// V1's page carries these rules inline (src/app.js: renderProfile) — V1 is
// not rewired to this file. The V2 app runs it, and
// scripts/test-member-profile.mjs keeps V1's own lines beside it. What GHIN
// said of the member is read by ghin-record.js, and how their index moved
// is drawn by index-history.js.
//
// Where the rules here are not V1's:
//   1. The member's record is read as far as it can be: the names that are
//      words, each on one line and cut to sixty letters; a gender that is
//      one of the two; a GHIN number that is one; the circles that are
//      words, forty of them at most. What the record holds besides is not
//      read. V1 takes the record as it stands.
//   2. 'all' is no circle of a member's own, as it is none on a game and
//      none on the members' list: it is not counted. V1 counts whatever
//      the list holds.
//   3. A game's invited members are a list, or the map a database makes of
//      a list that has gaps. V1 counts a list only.
//   4. Who follows whom is counted as the members' list reads it: a member
//      kept there with anything but nothing. V1 counts every key.
//   5. Nothing but a list or a map is gone through, and no further than a
//      thousand places: a game has no more flights, a flight no more
//      players, a game no more invited members.
//
// Kept as V1 has them: a member's game is one they made, play in or wait
// for a place in; a deleted game is no game; a game they made counts among
// the games they made whether they play in it or not, and a game they were
// invited to among those whether they joined it or not.
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import { isGender } from './gender.js';
import { isAddress } from './member-coaching.js';
import { MOST_NAME, circleIdsOf, ghinNumberOf, lineOf } from './member-list.js';
import { isMap } from './record-kinds.js';

// A list's places are read no further than this, however long the list says it is.
const MOST_PLACES = 1000;
// A word that names a role is no longer than a key.
const MOST_KEY = 64;

/** When a record was made, as a number or written out in figures: a time above nought, as any is. null for anything else. */
const momentOf = (v) => {
  const at = typeof v === 'number' ? v : typeof v === 'string' && /^\d{1,16}$/.test(v) ? Number(v) : NaN;
  return Number.isFinite(at) && at > 0 ? at : null;
};

/**
 * A member's own record (users/{id}) as far as their page reads it. `id` is
 * the key the record is kept at — the member the phone is signed in as —
 * and never what the record says of itself:
 *
 *   { id, firstName, lastName, username, name, fullName,   each '' where the record has none
 *     gender,        'male', 'female' or ''
 *     ghinNumber,    its digits, or ''
 *     role,          the word the record has, or ''
 *     createdAt,     a number, or null
 *     communities }  the circles the record names, each once, 'all' not among them
 *
 * A record that is no record reads as a member with nothing to their name.
 */
export function soundViewer(record, id) {
  const u = isMap(record) ? record : {};
  return {
    id: isAddress(id) ? id : '',
    firstName: lineOf(u.firstName, MOST_NAME),
    lastName: lineOf(u.lastName, MOST_NAME),
    username: lineOf(u.username, MOST_NAME),
    name: lineOf(u.name, MOST_NAME),
    fullName: lineOf(u.fullName, MOST_NAME),
    gender: isGender(u.gender) ? u.gender : '',
    ghinNumber: ghinNumberOf(u.ghinNumber),
    role: typeof u.role === 'string' && u.role.length <= MOST_KEY ? u.role : '',
    createdAt: momentOf(u.createdAt),
    communities: circleIdsOf(u).filter(circle => circle !== 'all'),
  };
}

/** What a list holds, a list or the map a database makes of one: its first thousand places. Nothing else is a list. */
function placesOf(v) {
  if (Array.isArray(v)) return v.length > MOST_PLACES ? v.slice(0, MOST_PLACES) : v;
  if (!isMap(v)) return [];
  const out = [];
  for (const key of Object.keys(v)) {
    if (out.length >= MOST_PLACES) break;
    out.push(v[key]);
  }
  return out;
}

/** Whether a member is in one of a game's flights or waits for a place in it (game-time.js: isPlayerInGame). */
function playsIn(game, id) {
  const here = (players) => placesOf(players).some(p => isMap(p) && p.id === id);
  return placesOf(game.groups).some(here) || here(game.waitingList);
}

/** How many members are kept in a map of who follows whom: every one kept there with anything but nothing. */
function keptIn(map) {
  if (!isMap(map)) return 0;
  let n = 0;
  for (const key of Object.keys(map)) if (map[key]) n += 1;
  return n;
}

/**
 * The figures of a member's page:
 *
 *   { games, created, invited, followers, following, circles }
 *
 * `viewer` is soundViewer(); `games` is every game as the database hands
 * them over, a list; `follows` and `followers` are the member's own maps of
 * who follows whom. `games`, `created` and `invited` are null while the
 * games are not read (`games` is no list), `followers` and `following`
 * while their map is not (undefined or null): a figure that is not known is
 * not written as nought.
 */
export function profileCounts({ viewer, games, follows, followers }) {
  const id = viewer.id;
  let played = null;
  let created = null;
  let invited = null;
  if (Array.isArray(games)) {
    played = 0;
    created = 0;
    invited = 0;
    for (const game of id ? games : []) {
      if (!isMap(game) || game.status === 'deleted') continue;
      const made = game.createdBy === id;
      if (made) created += 1;
      if (made || playsIn(game, id)) played += 1;
      if (placesOf(game.invitedIds).includes(id)) invited += 1;
    }
  }
  const known = (map) => map !== undefined && map !== null;
  return {
    games: played,
    created,
    invited,
    followers: known(followers) ? keptIn(followers) : null,
    following: known(follows) ? keptIn(follows) : null,
    circles: viewer.communities.length,
  };
}
