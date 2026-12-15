// A match-play tournament's record, as far as it can be read. The scoring
// (matchplay.js) reads three places of a record that way itself — a side, a
// number of holes, a session's key — and takes the rest as it finds it,
// because V1's own pages write a record that way. A record mended by hand in
// the database is held to nothing, and one wrong place in it must not take a
// whole page down. So the V2 app's rules read a record through this file
// first (tournament-list.js, tournament-match.js, match-score.js): what is
// not what it should be is read as though it were not there, and the rest
// reads as before. A record that holds what it should comes back equal to
// what went in.
//
// Pure, and the record it is given is not changed: it gets back a copy.

// The caps and what makes a key are the scoring's own, so that the two
// cannot come apart: the most holes a match is read over (36), the most
// players on one side (4), and the longest a key is (64) — which here is
// also the longest a match's own words are read: its tee time, its number,
// its format. What a count, a handicap and a number a page shows as it
// stands are is told as the tournament's own reader tells them
// (record-kinds.js).
import { DEFAULT_HOLES, HALVED, MOST_HOLES, MOST_A_SIDE, MOST_LETTERS, isKey } from './matchplay.js';
import { isMap, isWord, isShort, isCount, isHcp, isLabel, keep } from './record-kinds.js';

export { MOST_HOLES, MOST_A_SIDE, MOST_LETTERS };

/** The most days a tournament's sessions are read to be spread over: a year of them. */
export const MOST_DAYS = 366;

/**
 * The entries of a place that are records themselves, each under the key it
 * is kept by and read through `each`. A place that is no collection of
 * records holds none.
 */
function records(v, each) {
  if (!v || typeof v !== 'object') return {};
  return Object.fromEntries(Object.entries(v)
    .filter(([key, entry]) => isKey(key) && isMap(entry))
    .map(([key, entry]) => [key, each(entry)]));
}

/** A roster entry: a name that is no word is no name, and a handicap is a number a handicap can be. */
function soundPlayer(entry) {
  const out = { ...entry };
  keep(out, 'name', isWord);
  keep(out, 'hcp', isHcp);
  return out;
}

/** How many entries a list has, whichever way the database hands it back; Infinity for what is no list. */
const lengthOf = (v) => (Array.isArray(v) ? v.length : isMap(v) ? Object.keys(v).length : Infinity);

/**
 * The holes of the course a playoff goes round — «1, 8, 9»: a list of holes
 * a course has, no longer than a match is read over.
 */
const isHoleList = (v) => lengthOf(v) <= MOST_HOLES && Object.values(v).every(isCount(DEFAULT_HOLES));

/** A session: its id is a key, its format and its start are words, its day is one of the tournament's. */
function soundSession(session) {
  const out = { ...session };
  keep(out, 'id', isKey);
  keep(out, 'format', isShort);
  keep(out, 'startTime', isShort);
  keep(out, 'day', isCount(MOST_DAYS));
  keep(out, 'holeList', isHoleList);
  return out;
}

/**
 * A match's holes as far as they are read: the results under 1 …
 * MOST_HOLES. What is kept past that, or under anything that is no hole, is
 * left behind — a playoff's sudden death is read one hole after another for
 * as long as the record goes on, so the record must end somewhere.
 */
function holesOf(v) {
  if (!v || typeof v !== 'object') return null;
  const within = Array.isArray(v) ? v.length <= MOST_HOLES + 1
    : Object.keys(v).every(k => Number(k) >= 0 && Number(k) <= MOST_HOLES);
  if (within) return v;
  const out = {};
  for (let hole = 1; hole <= MOST_HOLES; hole++) if (v[hole] !== undefined) out[hole] = v[hole];
  return out;
}

/**
 * What a match keeps hole by hole beside the results — who entered a hole,
 * the change asked for on one — as far as it is read: the entries under 1 …
 * MOST_HOLES that are records, each read through `each`, which hands back
 * null for one that says nothing. A record by hole comes back, whichever way
 * the database handed the place over; null for what is no collection at all.
 */
function byHole(v, each) {
  if (!v || typeof v !== 'object') return null;
  const out = {};
  for (let hole = 1; hole <= MOST_HOLES; hole++) {
    const entry = isMap(v[hole]) ? each(v[hole]) : null;
    if (entry) out[hole] = entry;
  }
  return out;
}

/** Who entered a hole: a member, by their key. An entry that names nobody says nothing. */
function soundEnterer(entry) {
  return isKey(entry.by) ? { ...entry } : null;
}

/** What a change asked for on a hole can ask: a side's hole, a halved one, or the hole taken away. */
export const REQUESTS = ['a', 'b', HALVED, 'clear'];

/**
 * A change asked for on a hole: what it asks is one of the four things a
 * change can ask (REQUESTS), who asks is a member's key, and their name a
 * word. One that asks for anything else is no request.
 */
function soundRequest(entry) {
  if (!REQUESTS.includes(entry.value)) return null;
  const out = { ...entry };
  keep(out, 'by', isKey);
  keep(out, 'byName', isWord);
  return out;
}

function soundMatch(match) {
  const out = { ...match };

  // Who plays: a list for each side. Anything else is nobody; in a list, what is no player's key is left out.
  if (isMap(match.players)) {
    out.players = { ...match.players };
    ['a', 'b'].forEach((k) => {
      if (Array.isArray(out.players[k])) out.players[k] = out.players[k].filter(isKey).slice(0, MOST_A_SIDE);
      else delete out.players[k];
    });
  } else delete out.players;

  const holes = holesOf(match.holes);
  if (holes) out.holes = holes;
  else delete out.holes;

  // The holes it is played over: a whole number of them, as a number or written out. Anything else is read as the
  // scoring reads a match that does not say — eighteen.
  keep(out, 'totalHoles', (v) => (typeof v === 'number' || typeof v === 'string')
    && Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= MOST_HOLES);
  keep(out, 'holeList', isHoleList);

  keep(out, 'sessionId', isKey);
  keep(out, 'number', isLabel);
  keep(out, 'teeTime', isShort);
  keep(out, 'format', isShort);
  keep(out, 'scorerIds', isMap);

  // Beside the holes: who entered each, and the changes waiting for that member's consent (match-score.js).
  const place = (key, each) => {
    const read = byHole(match[key], each);
    if (read) out[key] = read; else delete out[key];
  };
  place('holeMeta', soundEnterer);
  place('pending', soundRequest);
  return out;
}

/**
 * A tournament's `mp` to read: its teams, roster, sessions and matches, with
 * whatever in them is not what it should be left out. A place the record
 * does not have is not made up — what kind of tournament it is hangs on
 * whether it has teams or sessions (matchplay.js: tnKind), and a record read
 * through here is the same kind it was.
 *
 * null for an `mp` that is no record at all.
 */
export function soundMp(mp) {
  if (!isMap(mp)) return null;
  const out = { ...mp };
  const part = (key, read) => {
    if (mp[key]) out[key] = read(mp[key]);
    else delete out[key];
  };
  part('teams', (teams) => {
    const sound = isMap(teams) ? { ...teams } : {};
    keep(sound, 'a', isMap);
    keep(sound, 'b', isMap);
    return sound;
  });
  part('roster', roster => records(roster, soundPlayer));
  part('sessions', sessions => records(sessions, soundSession));
  part('matches', matches => records(matches, soundMatch));
  return out;
}
