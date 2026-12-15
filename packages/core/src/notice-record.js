// A member's notices (notifications/{memberId}), as far as they can be read.
//
// Anyone can write under notifications/, and the rules that read a notice —
// which still stand, how several about one game fold into a row, which have
// had their time and are cleared away (notices.js, and the V2 app's notices
// screen) — must not be stopped by one that holds what a notice should not.
// So the V2 app reads the member's notices through this file, once, where it
// takes them from the database (apps/mobile: src/data/notifications.ts):
// the copy every record gets (sound-copy.js), then the places those rules
// read held to their kind — a word where a word is read, a number where a
// moment is — and what is not what it should be read as though it were not
// there. A notice is known by the key it is kept under.
//
// None of this makes a notice one the rules clear away that they would not
// have cleared as the record stands, wherever they can read the record at
// all: the day and the time a notice's game starts are read as the rules
// read them (startWord), and any other place left out is one they read past
// already — a moment that is no number, a game named by what is no word.
//
// Pure, and what it is given is not changed.

import { soundCopy } from './sound-copy.js';
import { isMap, isWord, isShort, isUpTo, keep } from './record-kinds.js';
import { LAST_MOMENT } from './tournament-record.js';

/** What a notice says in words: who, the game's place, what changed, a worded notice's own title and line, the page it names. */
const WORDS = ['from', 'gameLocation', 'changes', 'title', 'body', 'tnId', 'link'];
/** The game's day and time, as V1 writes them: what tells when a notice has had its time. */
const START = ['gameDate', 'gameTime'];
/** Moments, as the clock tells them: when it was made, when it was read; none past the last a date can name. */
const MOMENTS = ['createdAt', 'readAt'];

/**
 * The game's day or time, read the way the rules read it — as a word — so
 * that a notice is said to have had its time exactly when the rules, handed
 * the record itself, would say so: a word stays as it is, whatever its
 * length; nothing, nought or a blank stays as it is, a start that is not
 * named; a number, a yes or a list is the word it would be written as; a
 * map, which no rule can read as a day, is left out.
 */
function startWord(out, key) {
  const v = out[key];
  if (v === undefined || !v || isWord(v)) return;
  if (isMap(v)) delete out[key];
  else out[key] = String(v);
}

/**
 * A notice to read: a copy of the record with whatever in it is not what it
 * should be left out. null for what is no record at all.
 */
export function soundNotice(n) {
  if (!isMap(n)) return null;
  const out = soundCopy(n);
  WORDS.forEach(key => keep(out, key, isWord));
  keep(out, 'type', isShort);
  START.forEach(key => startWord(out, key));
  const isMoment = isUpTo(LAST_MOMENT);
  MOMENTS.forEach(key => keep(out, key, (v) => typeof v === 'number' && isMoment(v)));
  // The game it is about: V1 writes a game's id, a tournament's notices a word of their own («tn:…»); a number is
  // read as the rules have always read one.
  keep(out, 'gameId', (v) => isWord(v) || typeof v === 'number');
  return out;
}

/**
 * The notices in what the database told of a member's place, each read
 * soundly and known by the key it is kept under. What is no record, and
 * what is kept under a name every object answers to, is left out.
 */
export function soundNotices(data) {
  const out = [];
  if (!isMap(data)) return out;
  for (const [key, record] of Object.entries(data)) {
    if (key === '' || key in Object.prototype) continue;
    const n = soundNotice(record);
    if (n) out.push({ ...n, id: key });
  }
  return out;
}
