// A match-play tournament's record, as far as it can be read. The scoring
// (matchplay.js) trusts what it is handed — a side is a list of players, a
// match has a sensible number of holes — because V1's own pages write a
// record that way. A record mended by hand in the database is held to
// nothing, and one wrong place in it must not take a whole page down. So the
// V2 app's rules read a record through this file first (tournament-list.js,
// tournament-match.js): what is not what it should be is read as though it
// were not there, and the rest reads as before. A record that holds what it
// should comes back equal to what went in.
//
// Pure, and the record it is given is not changed: it gets back a copy.

/** The most holes a match is read over, a playoff's extra ones with them: two rounds. */
export const MOST_HOLES = 36;
/** The most players read on one side of a match. No format has more than two; a longer list is cut here. */
export const MOST_A_SIDE = 4;
/** The longest a key is, and the longest a match's own words are read: its tee time, its number, its format. */
export const MOST_LETTERS = 64;

const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isWord = (v) => typeof v === 'string';
const isShort = (v) => typeof v === 'string' && v.length <= MOST_LETTERS;

/**
 * Whether a word can be the key something is kept under — a player, a
 * session, a match. An empty one cannot, nor one longer than any key is, nor
 * a name every object answers to whatever was put in it (`constructor`,
 * `toString` …): looked up, such a name finds what nobody kept there.
 */
const isKey = (v) => isShort(v) && v !== '' && !(v in Object.prototype);

/** Takes a place out of a copy when what it holds is not what it should be. */
function keep(out, key, ok) {
  if (out[key] !== undefined && !ok(out[key])) delete out[key];
}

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

/** A roster entry: a name that is no word is no name. */
function soundPlayer(entry) {
  const out = { ...entry };
  keep(out, 'name', isWord);
  return out;
}

/** A session: its id is a key, its format and its start are words. */
function soundSession(session) {
  const out = { ...session };
  keep(out, 'id', isKey);
  keep(out, 'format', isShort);
  keep(out, 'startTime', isShort);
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

/** How many entries a list has, whichever way the database hands it back; Infinity for what is no list. */
const lengthOf = (v) => (Array.isArray(v) ? v.length : isMap(v) ? Object.keys(v).length : Infinity);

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
  // The holes of the course a playoff goes round.
  keep(out, 'holeList', (v) => lengthOf(v) <= MOST_HOLES);

  keep(out, 'sessionId', isKey);
  keep(out, 'number', (v) => (typeof v === 'number' ? Number.isFinite(v) : isShort(v)));
  keep(out, 'teeTime', isShort);
  keep(out, 'format', isShort);
  keep(out, 'scorerIds', isMap);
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
