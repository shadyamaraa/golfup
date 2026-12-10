// A program's own page, a request to join it and that request taken back,
// apart from any screen: what the page of one program shows — what it is,
// whose, for whom, its prices, and where the member looking stands with it
// — and the two changes a member makes there: asking to join at one of its
// prices, and taking that request back.
//
// The shapes are coaching-programs.js's, which V1 runs too, and this file
// asks it and member-coaching.js. What it adds is what V1's page does around
// them inline (src/coaching-program-page.js: renderProgramPage, joinDialog;
// src/store.js: enrollInProgram, leaveProgram; src/app.js: coachNotify) —
// V1 is not rewired to this file. The V2 app runs it, and
// scripts/test-program-joining.mjs keeps V1's own lines beside it.
//
// Where the rules here are not V1's:
//   1. A program is read as member-coaching.js reads one (its rule 1): as
//      far as it can be, and copied before a rule reads it. Besides what is
//      read there, what a program says of itself is cut to the thousand
//      letters the database holds it to; how many learn on one fee is a
//      whole number from two to ten, and anything else is one (V1 shows
//      whatever figure is written); and of a request, the price's name and
//      amount are read as a program's are (V1 writes out whatever is there).
//   2. A price is known by the place it is kept at. A request names that
//      place, and carries the name and the amount as they are kept there:
//      which is what the database holds a request to. V1 counts the prices
//      it lists, so where a place before it is empty, or holds a row with
//      no name, it names another place than the one the price is kept at.
//   3. A price can be asked for only where a request for it can be kept as
//      the member is shown it: at one of the six places, under a name no
//      longer than a request carries, with an amount that is the whole
//      number the page says. Any other is listed, as V1 lists it, and is
//      none to choose.
//   4. A request is checked before it is sent, against the coach, the
//      program and the member's own request as they are read at the press.
//      Nothing is written for a program that is no longer on offer — hidden
//      since, or its coach switched off — for one's own, where a request
//      already stands, or for a price that no longer reads as the member
//      was shown it. V1 sends what its page showed when it was drawn.
//   5. A note is cut as a lesson's is (lesson-booking.js, its rule 6).
//   6. A request's moment is by the clock handed in — the database's, where
//      the caller has it (V1: the phone's own).
//   7. A request is taken back by removing what is there of it: the
//      request, and the program on the member's own list where it stands
//      there. V1 always removes both.
//   8. When nothing was asked, why is told: the program is no longer on
//      offer, a request already stands, the price is no longer what was
//      shown, or the database did not take it (V1 has one line for all).
//
// Kept as V1 has them: who is shown a program — anyone while it is
// published and its coach takes bookings; and, whatever has become of it
// since, its coach, an admin, and a member who asked to join it — and that
// there is none to show without a title or without a coach who has a
// member's record; that a request is one write to two places, both or
// neither, and for a program made with V1's own form the very record V1
// writes (enrollWrites); that leaving one whose request and list entry both
// stand is V1's write (unenrollWrites); and the notices a coach is sent,
// after the write and not waited for, each opening the coach's own desk.
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import { isCoach } from './coaching.js';
import { MAX_OPTIONS, PEOPLE_MAX, POSTER_MAX_CHARS, enrollKey } from './coaching-programs.js';
import { quietly } from './game-join.js';
import { lessonNote } from './lesson-booking.js';
import { MOST_LABEL, MOST_NOTICE, amountOf, coachNotice, isAddress, soundCoaches, soundPrograms, wordOf } from './member-coaching.js';
import { isMap, numberOf } from './record-kinds.js';

// ---- What a record may hold ----

/** The longest a program's words about itself are shown (the database holds them to the same). */
export const MOST_SUMMARY = 1000;

/** The page of V1 a notice about a request opens: the coach's own desk (V1: renderProgramPage, joinDialog). */
const DESK_LINK = '#/coaching/me';

/** The places a program's prices are kept at, and the only ones a request may name. */
const PLACE = /^[0-5]$/;

/** Whether anything is kept at a place: the database hands over null for nothing. */
const isThere = (v) => v !== null && v !== undefined;

/**
 * A program's prices as they are kept, each with the place it is kept at:
 * the first MAX_OPTIONS that have a name, in the order the database hands
 * them over — the very rows member-coaching.js reads a program's price line
 * from. `kept` is the name as it stands there. `program` is a record.
 */
function pricesOf(program) {
  const rows = program.options;
  const out = [];
  const take = (key, o) => {
    const label = isMap(o) ? wordOf(o.label, MOST_LABEL) : '';
    if (!label) return;
    const price = amountOf(o.price);
    // A request is kept only for one of the six places, and carries the name and the amount as they stand there: a
    // name no longer than a request's may be, and the very number shown.
    const askable = PLACE.test(key) && o.label.length <= MOST_LABEL && o.price === price;
    out.push({ key, label, price, askable, kept: o.label });
  };
  // The database hands a list back as a map once a place in it was emptied.
  if (Array.isArray(rows)) {
    for (let i = 0; i < rows.length && out.length < MAX_OPTIONS; i += 1) take(String(i), rows[i]);
  } else if (isMap(rows)) {
    for (const key of Object.keys(rows)) {
      if (out.length >= MAX_OPTIONS) break;
      take(key, rows[key]);
    }
  }
  return out;
}

/**
 * One program with its coach, soundly read; null where there is no such
 * program to show anybody: one kept under no key, with no title, or of a
 * coach with no member's record.
 */
function readProgram({ coach, hasMember, program, coachId, programId }) {
  if (!isAddress(coachId) || !isAddress(programId) || hasMember !== true) return null;
  const sound = soundPrograms({ [coachId]: { [programId]: program } });
  const p = Object.hasOwn(sound, coachId) && Object.hasOwn(sound[coachId], programId) ? sound[coachId][programId] : null;
  if (!p) return null;
  const listed = isCoach(soundCoaches({ [coachId]: coach }), coachId);
  const people = Math.round(numberOf(program.people));
  return {
    listed,
    open: p.active && listed,
    title: p.title,
    level: p.level,
    summary: wordOf(program.summary, MOST_SUMMARY),
    people: people >= 2 && people <= PEOPLE_MAX ? people : 1,
    poster: program.hasPoster === true,
    thumb: p.thumb,
    options: pricesOf(program),
  };
}

/** What a request says it asked for; null where none is kept. */
function askedOf(request) {
  if (!isThere(request)) return null;
  return isMap(request) ? { label: wordOf(request.label, MOST_LABEL), price: amountOf(request.price) } : { label: '', price: 0 };
}

/**
 * A program's poster as it is kept (coachPosters/{coachId}/{programId}):
 * the picture, or null for none — and for one longer than a poster may be.
 */
export const soundPoster = (raw) => (typeof raw === 'string' && raw.length > 0 && raw.length <= POSTER_MAX_CHARS ? raw : null);

// ---- A program's page ----

/**
 * The page of one program, from what was read.
 *
 *   coach      coaches/{coachId}
 *   hasMember  whether that member's record is there
 *   program    coachPrograms/{coachId}/{programId}
 *   request    coachEnrollments/{coachId}/{programId}/{memberId}: the
 *              member's own request to join; null for none
 *   admin      whether the member looking is an admin
 *
 * It answers with null where there is no such program to show this member
 * (V1: «Ийм сургалт олдсонгүй») — none with a title, a coach with no
 * member's record, or one that is not on offer and is neither the member's
 * own, nor one they asked to join, nor looked at by an admin — and
 * otherwise with
 *
 *   own      whether the member looking is its coach
 *   open     whether it is on offer: published, and its coach taking bookings
 *   listed   whether its coach is taking bookings, and so has a page
 *   title    its name
 *   level    'all' | 'beginner' | 'intermediate' | 'advanced'
 *   summary  what it says of itself, as it was written; '' for nothing
 *   people   how many learn on one fee: 1, or 2 to 10
 *   poster   whether it has a poster to read
 *   thumb    the small picture as it is kept, or null
 *   options  its prices, [{ key, label, price, askable }] — `key` the place
 *            the price is kept at, `price` 0 where none is set, `askable`
 *            whether a request for it can be kept
 *   asked    what the member asked for, { label, price }, or null — `label`
 *            '' where the request names none
 *   mayAsk   whether the member can ask to join now: on offer, not their
 *            own, not asked already, and with a price to ask for
 */
export function programPage({ coach, hasMember, program, request, coachId, programId, memberId, admin }) {
  const read = readProgram({ coach, hasMember, program, coachId, programId });
  if (!read) return null;
  const own = memberId === coachId;
  const asked = askedOf(request);
  if (!(read.open || own || asked || admin === true)) return null;
  const options = read.options.map(({ key, label, price, askable }) => ({ key, label, price, askable }));
  return {
    own,
    open: read.open,
    listed: read.listed,
    title: read.title,
    level: read.level,
    summary: read.summary,
    people: read.people,
    poster: read.poster,
    thumb: read.thumb,
    options,
    asked,
    mayAsk: read.open && !own && !asked && options.some(o => o.askable),
  };
}

// ---- The two changes ----

/**
 * The write that asks to join (V1: enrollWrites): the request under the
 * program, and the program on the member's own list — both or neither.
 * `option` is one of pricesOf's rows; `note` is sent only where there is one.
 */
function joinWrites(coachId, id, playerId, option, note, now) {
  const request = { option: option.key, label: option.kept, price: option.price, at: now };
  if (note) request.note = note;
  return {
    [`coachEnrollments/${coachId}/${id}/${playerId}`]: request,
    [`playerPrograms/${playerId}/${enrollKey(coachId, id)}`]: { coachId, programId: id, at: now },
  };
}

/**
 * The write that takes a request back (V1: unenrollWrites): the request,
 * and — where it stands there (`listed`) — the program on the member's own
 * list.
 */
function leaveWrites(coachId, id, playerId, listed) {
  const out = { [`coachEnrollments/${coachId}/${id}/${playerId}`]: null };
  if (listed) out[`playerPrograms/${playerId}/${enrollKey(coachId, id)}`] = null;
  return out;
}

/**
 * @typedef {object} JoiningIo
 * @property {(writes: Record<string, unknown>) => Promise<unknown>} write  One write to several places, all or none; rejects when the database refuses it.
 * @property {(memberId: string, notice: object) => unknown} sendNotice  The record under that member's notifications.
 */

/**
 * The coach is told, where there is something to tell them: started and
 * not waited for, and one that cannot be written undoes nothing (V1).
 * Nobody is sent a notice about what they did themselves, and none goes
 * out with no heading.
 */
function tell(io, coachId, memberId, notice) {
  if (coachId === memberId) return;
  quietly(() => (notice && wordOf(notice.title, MOST_NOTICE) ? io.sendNotice(coachId, coachNotice(notice.title, notice.body, DESK_LINK)) : undefined));
}

/**
 * Ask to join a program, by V1's steps (joinDialog, «Бүртгүүлэх»;
 * store.enrollInProgram): the request and the member's own list in one
 * write; then the coach is told.
 *
 * `coach`, `hasMember`, `program` and `request` are as programPage takes
 * them, read at the press — `request` null where the member has none, and
 * never left out: nothing is sent before it has been read. `shown` is the
 * price the member chose, as the page listed it: { key, label, price }.
 * `note` is what the member wrote for the coach, `now` the moment the
 * request is made at, `notice` the heading and the line the coach is sent.
 *
 * @param {{ io: JoiningIo, coach: unknown, hasMember: boolean, program: unknown, request: unknown, coachId: string, programId: string,
 *   memberId: string, shown: { key: string, label: string, price: number }, note?: unknown, now: number,
 *   notice?: { title: string, body: string } | null }} input
 * @returns {Promise<{ ok: true, key: string, label: string, price: number }
 *   | { ok: false, why: 'not' | 'asked' | 'closed' | 'changed' | 'refused' }>}
 *   'not': nothing here to ask for — no such program, or the member's own;
 *   'asked': a request of the member's already stands; 'closed': the
 *   program is no longer on offer; 'changed': the price chosen is no longer
 *   what the member was shown, or is none to ask for; 'refused': the
 *   database did not take it
 */
export async function joinProgram({ io, coach, hasMember, program, request, coachId, programId, memberId, shown, note, now, notice }) {
  if (!isAddress(memberId) || request === undefined || !Number.isFinite(now) || !(now > 0)) return { ok: false, why: 'not' };
  const read = readProgram({ coach, hasMember, program, coachId, programId });
  if (!read || memberId === coachId) return { ok: false, why: 'not' };
  if (isThere(request)) return { ok: false, why: 'asked' };
  if (!read.open) return { ok: false, why: 'closed' };
  const option = isMap(shown) ? read.options.find(o => o.key === shown.key) : null;
  if (!option || !option.askable || option.label !== shown.label || option.price !== shown.price) return { ok: false, why: 'changed' };
  try {
    await io.write(joinWrites(coachId, programId, memberId, option, lessonNote(note), Math.round(now)));
  } catch {
    return { ok: false, why: 'refused' };
  }
  tell(io, coachId, memberId, notice);
  return { ok: true, key: option.key, label: option.label, price: option.price };
}

/**
 * Take a request to join back, by V1's steps («Бүртгэлээ цуцлах»;
 * store.leaveProgram): what is there of it is removed in one write; then
 * the coach is told.
 *
 * `request` is the member's own request and `entry` the program on their
 * own list (playerPrograms/{memberId}/{key}), each as it is read at the
 * press: null where there is none, and neither left out.
 *
 * @param {{ io: JoiningIo, request: unknown, entry: unknown, coachId: string, programId: string, memberId: string,
 *   notice?: { title: string, body: string } | null }} input
 * @returns {Promise<{ ok: true } | { ok: false, why: 'not' | 'refused' }>}
 *   'not': no request of the member's stands; 'refused': the database did
 *   not take it
 */
export async function leaveProgram({ io, request, entry, coachId, programId, memberId, notice }) {
  if (!isAddress(coachId) || !isAddress(programId) || !isAddress(memberId)) return { ok: false, why: 'not' };
  if (!isThere(request) || entry === undefined) return { ok: false, why: 'not' };
  try {
    await io.write(leaveWrites(coachId, programId, memberId, isThere(entry)));
  } catch {
    return { ok: false, why: 'refused' };
  }
  tell(io, coachId, memberId, notice);
  return { ok: true };
}
