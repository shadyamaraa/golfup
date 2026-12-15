// A tournament's record, as far as it can be read.
//
// The rules that work a tournament out — the board, the flights, a player's
// card (strokeplay.js, tournament-sheet.js and the files that stand on them)
// — trust what they are handed: a number of rounds is a small whole number,
// a card is strokes under the holes 1 … 18, a saved line has a list of
// rounds. V1's own pages write a record that way. A record mended by hand in
// the database is held to nothing, and one wrong place in it must not take a
// page down. So the V2 app reads every tournament through this file, once,
// where it takes it from the database (apps/mobile: src/data/tournaments.ts):
// what is not what it should be is read as though it were not there, and the
// rest reads as before.
//
// Two steps. First the copy every record gets (sound-copy.js): maps, lists,
// words, numbers and yes-or-no, and no entry under a name every object
// answers to. Then the places the rules read are held to their kind
// (record-kinds.js): a word where a word is read, a count where a count is,
// a map where things are kept by key. The numbers a rule goes round by have
// an end, and a number a page shows as it stands — a handicap, a par, a
// flight's number, a total on a saved board — is one such a thing can be.
// Match play is read by its own file (match-record.js).
//
// A record that holds what it should comes back equal to what went in. The
// log of who entered what (`sp.audit`, `mp.audit`) is most of a record that
// has been played and no rule reads it: it is left out unless it is asked
// for (`log`: V1's admin reads it), and then it is carried along as the copy
// made it.
//
// Pure, and the record it is given is not changed: it gets back a copy.

import { soundCopy } from './sound-copy.js';
import { soundMp, MOST_A_SIDE } from './match-record.js';
import { SP_HOLES } from './strokeplay.js';
import {
  MOST_HCP, MOST_NUMBER, isMap, isWord, isShort, isName, isCount, isWithin, isUpTo, isHcp, isLabel, keep,
} from './record-kinds.js';

export { MOST_HCP, MOST_NUMBER };

/** The most rounds a tournament is read over. V1's form offers four. */
export const MOST_ROUNDS = 9;
/** The most strokes read on one hole: as many as a card's cell has room for. */
export const MOST_STROKES = 99;
/** The most players a field is read to have: the places a cut keeps, the most that may enter. V1's form takes a cut of up to 500. */
export const MOST_FIELD = 9999;
/** The largest a course's par, its rating or its slope is read. A slope goes up to 155. */
export const MOST_RATING = 199;
/** The latest moment a record is read to have been changed at: the last one a date can say. */
export const LAST_MOMENT = 8.64e15;
/** The longest a key is: the database's own limit. A team's key is its members' joined, so it is long. */
export const MOST_KEY_LETTERS = 768;

/**
 * Whether a word can be the key something is kept under — a player, a flight.
 * An empty one cannot, nor one longer than the database keeps, nor a name
 * every object answers to: looked up, such a name finds what nobody kept
 * there.
 */
const isKey = (v) => typeof v === 'string' && v !== '' && v.length <= MOST_KEY_LETTERS && !(v in Object.prototype);

/** A score as a saved line holds one: a number of four figures at most, one written out, or a blank. */
const isScore = (v) => v === null || v === '' || isWithin(MOST_NUMBER)(v);

/**
 * What a place keeps under the numbers 1 … `most` — the rounds of a card, the
 * holes of a round. The database hands such a place back as a list or as a
 * map, and both are read. Anything kept there under something else, and any
 * entry `ok` does not take, is taken out of the copy.
 *
 * false for a place that keeps nothing by number at all.
 */
function numbered(place, most, ok) {
  if (!place || typeof place !== 'object') return false;
  for (const key of Object.keys(place)) {
    const n = Number(key);
    const at = Number.isInteger(n) && n >= 1 && n <= most && String(n) === key;
    if (!at || !ok(place[key])) delete place[key];
  }
  return true;
}

/**
 * What a place keeps by key — the roster, a round's flights. An entry that
 * is no record, or stands under what is no key, is taken out of the copy;
 * the rest are each read through `each`.
 *
 * false for a place that keeps nothing by key at all.
 */
function keyed(place, each) {
  if (!isMap(place)) return false;
  for (const [key, entry] of Object.entries(place)) {
    if (!isKey(key) || !isMap(entry)) delete place[key];
    else each(entry);
  }
  return true;
}

/** A map whose keys are what is read — a flight's players, a team's members: `{ pid: true }`. */
function keySet(place) {
  if (!isMap(place)) return false;
  for (const key of Object.keys(place)) if (!isKey(key)) delete place[key];
  return true;
}

/** A team's members: the keys of a map, and as many of them as a side has at most. */
function members(place) {
  if (!keySet(place)) return false;
  Object.keys(place).slice(MOST_A_SIDE).forEach((key) => { delete place[key]; });
  return true;
}

/** Runs `read` over a place the copy has, and takes the place out when `read` says it is not what it should be. */
function part(out, key, read) {
  if (out[key] !== undefined && !read(out[key])) delete out[key];
}

/** A roster entry: a player, or a team with its members. */
function soundPlayer(p) {
  keep(p, 'name', isName);
  keep(p, 'hcp', isHcp);
  keep(p, 'status', isWord);
  keep(p, 'kind', isWord);
  keep(p, 'division', isWord);
  keep(p, 'userId', isKey);
  part(p, 'members', members);
  // The flight the entry stands in, round by round.
  part(p, 'groups', (groups) => numbered(groups, MOST_ROUNDS, isKey));
}

/** A flight of a round's draw. Its number is a number or a word («A»), as V1 sorts and prints either. */
function soundFlight(g) {
  keep(g, 'number', isLabel);
  keep(g, 'teeTime', isShort);
  keep(g, 'startHole', isCount(SP_HOLES));
  part(g, 'players', keySet);
}

/** Stroke play: the roster, the cards, the draw. */
function soundSp(sp) {
  if (!isMap(sp)) return false;
  part(sp, 'players', (players) => keyed(players, soundPlayer));
  // A card: under the player's key, round by round, the strokes hole by hole.
  part(sp, 'scores', (scores) => {
    if (!isMap(scores)) return false;
    for (const [pid, rounds] of Object.entries(scores)) {
      const card = isKey(pid) && numbered(rounds, MOST_ROUNDS,
        (holes) => numbered(holes, SP_HOLES, isCount(MOST_STROKES)));
      if (!card) delete scores[pid];
    }
    return true;
  });
  part(sp, 'groups', (groups) => numbered(groups, MOST_ROUNDS, (flights) => keyed(flights, soundFlight)));
  return true;
}

/**
 * The rounds of a saved line: a list, a score or a blank in each place,
 * MOST_ROUNDS at most. A list saved with blanks before its only score
 * comes back from the database as a map of its places (`{ 2: 71 }`), and is
 * read as the list it was; a map with no such place in it is no list of
 * rounds.
 */
function soundRounds(e, key) {
  const kept = e[key];
  if (kept === undefined) return;
  let length = 0;
  if (Array.isArray(kept)) length = Math.min(kept.length, MOST_ROUNDS);
  else if (isMap(kept)) for (let i = 0; i < MOST_ROUNDS; i++) if (kept[i] !== undefined) length = i + 1;
  if (!length && !Array.isArray(kept)) { delete e[key]; return; }
  e[key] = Array.from({ length }, (_, i) => (isScore(kept[i]) ? kept[i] : null));
}

/**
 * The lines a record from before scores were kept in the app was saved
 * with. A list of records; what is no record in it is left out.
 */
function soundEntries(entries) {
  if (!Array.isArray(entries)) return null;
  const out = [];
  entries.forEach((e) => {
    if (!isMap(e)) return;
    keep(e, 'name', isName);
    // The member a line was saved for, where it says one: the list tells a member's own line by it, and a season
    // counts its people by it.
    keep(e, 'userId', isKey);
    keep(e, 'status', isWord);
    keep(e, 'division', isWord);
    keep(e, 'thru', isLabel);
    keep(e, 'sheetPos', isLabel);
    keep(e, 'total', isScore);
    keep(e, 'gross', isScore);
    keep(e, 'hcp', isHcp);
    soundRounds(e, 'rounds');
    soundRounds(e, 'grossRounds');
    out.push(e);
  });
  return out;
}

const WORDS = ['id', 'format', 'status', 'venue', 'city', 'course', 'tee', 'womenTee',
  'spScoring', 'spDivisions', 'spTeamRank', 'description', 'logo', 'hashtag'];
/**
 * The first day and the last. A day is ten letters as V1's form writes one, and it is read again every time
 * tournaments are put in order or a season is counted, so it is held to a short word: reading it costs what
 * reading a day costs, whatever the record holds there.
 */
const DAYS = ['startDate', 'endDate'];
/** What a course says of itself in numbers. */
const RATINGS = ['par', 'rating', 'slope', 'womenRating', 'womenSlope'];

/** What a record keeps under a key itself, and not what it answers with to any name. */
const own = (v, key) => (Object.hasOwn(v, key) ? v[key] : undefined);

/** A part of a record without its log of who entered what. */
function unlogged(v) {
  if (!isMap(v)) return v;
  const { audit: _, ...rest } = v;
  return rest;
}

/**
 * A tournament to read: a copy of the record with whatever in it is not what
 * it should be left out. A place the record does not have is not made up.
 * With `log`, the log of who entered what is carried along.
 *
 * null for what is no record at all.
 */
export function soundTournament(tn, { log = false } = {}) {
  if (!isMap(tn)) return null;
  const logOf = log ? (v) => v : unlogged;
  const out = soundCopy({ ...tn, sp: logOf(own(tn, 'sp')), mp: logOf(own(tn, 'mp')) });

  WORDS.forEach(key => keep(out, key, isWord));
  // Its name, and every name in it, a name's length at most (record-kinds.js: isName).
  keep(out, 'name', isName);
  DAYS.forEach(key => keep(out, key, isShort));
  RATINGS.forEach(key => keep(out, key, isUpTo(MOST_RATING)));
  keep(out, 'maxPlayers', isCount(MOST_FIELD));
  keep(out, 'spTeamSize', isCount(MOST_A_SIDE));
  keep(out, 'updatedAt', isUpTo(LAST_MOMENT));
  // When it was made: the home screen stands two that begin on the same day the newer first. (Whether the
  // admin keeps it off the home screen, homeHidden, is read for its truth alone, as V1 reads it: any kind will do.)
  keep(out, 'createdAt', isUpTo(LAST_MOMENT));
  // The numbers a rule goes round by.
  keep(out, 'rounds', isCount(MOST_ROUNDS));
  keep(out, 'currentRound', isCount(MOST_ROUNDS));
  keep(out, 'cutAfterRound', isCount(MOST_ROUNDS));
  keep(out, 'cutSize', isCount(MOST_FIELD));

  part(out, 'sp', soundSp);
  if (out.mp !== undefined) {
    const mp = soundMp(out.mp);
    if (mp) out.mp = mp; else delete out.mp;
    // The roster's names as the stroke roster's (match-record.js, which V1's pages read by too, holds them to words).
    if (mp && isMap(mp.roster)) for (const entry of Object.values(mp.roster)) keep(entry, 'name', isName);
  }
  if (out.entries !== undefined) {
    const entries = soundEntries(out.entries);
    if (entries) out.entries = entries; else delete out.entries;
  }

  // The partners: a list, or a map once something was taken out of the list.
  part(out, 'sponsors', (sponsors) => {
    if (!sponsors || typeof sponsors !== 'object') return false;
    for (const key of Object.keys(sponsors)) {
      const s = sponsors[key];
      if (!isMap(s)) { delete sponsors[key]; continue; }
      keep(s, 'name', isName);
      keep(s, 'logo', isWord);
      keep(s, 'link', isWord);
    }
    return true;
  });
  part(out, 'guide', (guide) => {
    if (!isMap(guide)) return false;
    keep(guide, 'text', isWord);
    keep(guide, 'image', isWord);
    return true;
  });
  return out;
}
