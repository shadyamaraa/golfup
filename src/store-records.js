// What the store hands the pages: a tournament or a game as far as it can be
// read. The pages and the rules they stand on trust a record — a name is a
// word, a number of rounds a small whole number, a card strokes under its
// holes — because the app's own forms write one that way. A record mended by
// hand in the database is held to nothing, and one wrong place in it must
// not take a page down. So every tournament and every game goes through
// here on its way out of store.js: what a record should not hold is read as
// though it were not there, and a record that is as it should be reads
// exactly as it did.
//
// A tournament gets the whole reading (tournament-record.js), with the log
// of who entered what carried along. A game gets the copy every record gets
// (sound-copy.js) — maps, lists, words, numbers and yes-or-no, no entry
// under a name every object answers to; its places are not held to their
// kinds.
//
// Pure: nothing here reads a database.

import { soundCopy } from './sound-copy.js';
import { soundTournament } from './tournament-record.js';

const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** What a place keeps, whichever way the database hands it back: a map's entries or a list's. */
const kept = (data) => (data && typeof data === 'object' ? Object.values(data) : []);

/** A tournament to hand to a page; null for what is no record. */
export const tournamentOf = (record) => soundTournament(record, { log: true });

/**
 * The tournaments kept under `tournaments/`: each one read, and those that
 * are no record or have no id left out. Without `deleted`, the soft-deleted
 * ones are left out too.
 */
export function tournamentsOf(data, { deleted = false } = {}) {
  return kept(data).map(tournamentOf)
    .filter(tn => tn && tn.id && (deleted || tn.status !== 'deleted'));
}

/** A game to hand to a page; null for what is no record. */
export const gameOf = (record) => (isMap(record) ? soundCopy(record) : null);

/** The games kept under `games/`: each one copied, and what is no record left out. */
export function gamesOf(data) {
  return kept(data).map(gameOf).filter(Boolean);
}
