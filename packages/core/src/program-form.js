// A coach's program as its form keeps it, apart from any screen: what the
// form opens on when a program is changed, what is kept of what a coach
// typed, how a picked picture is made small enough to keep, and the one
// change the form makes — saving the program, shown to the members or
// hidden from them.
//
// The shapes and the write are coaching-programs.js's, which V1 runs too
// (cleanProgram, programWrites), and this file asks it. What it adds is
// what V1's form does around them inline (src/coaching-program-page.js:
// newDraft, shrink, saveDraft; src/media.js: readImageFile; src/store.js:
// saveCoachProgram) — V1 is not rewired to this file. The V2 app runs it,
// and scripts/test-program-form.mjs keeps V1's own lines beside it.
//
// Where the rules here are not V1's:
//   1. The program a form opens on is read as member-coaching.js and
//      program-joining.js read one (their rule 1): as far as it can be,
//      and copied before a rule reads it. V1's form takes whatever is
//      written.
//   2. A save is checked before it is sent, against the coach's own record
//      and the program as they are read at the press. Nothing is written
//      for a member who is no longer a coach taking bookings, nor for a
//      change to a program that is no longer there: V1 sends what its form
//      held when it opened, and so writes a program that was removed since
//      anew, where the database lets it.
//   3. What a save keeps of the program beside what was typed — whether it
//      has a poster, its small picture, the moment it was made — is taken
//      from the program as it is read at the press (V1: as it was when the
//      form opened). A small picture the database would not take again is
//      left out, so that the rest can be saved.
//   4. A form for a new program is given the program's key once, and
//      writes that place at every press: where an earlier press was made
//      and its answer never came, the next writes over what that one
//      made, and keeps the moment it was made at. V1 makes the key at the
//      press, so a second press there makes a second program.
//   5. A poster the coach took away is removed whatever the form opened
//      on — the poster's own place is written empty — and no small picture
//      is kept without a poster. V1 leaves the poster's place alone where
//      its form opened on a program that had none.
//   6. Words are cut between two letters, never inside one (coach-desk.js,
//      its rule 7; V1 cuts at the length wherever that falls).
//   7. A new picture is handed on only as the steps here make one:
//      written as WebP or as JPEG, and no longer than a poster, or a small
//      picture, may be. Any other is told as one that was not saved, and
//      nothing is sent.
//   8. A picture is tried as WebP first and then as JPEG, as V1 tries it;
//      a phone that cannot write one of the two goes on to the other, and
//      what is drawn has to be of the kind asked for. V1's browser writes
//      a PNG in place of a kind it cannot write, and keeps it where it
//      fits.
//   9. A program is stamped by the clock handed in — the database's, where
//      the caller has it (V1: the phone's own).
//  10. When nothing was saved, why is told as far as it is known (V1 has
//      one line, and a step it goes back to).
//
// Kept as V1 has them: what is kept of what was typed (cleanProgram: a
// name of eighty letters at most, one of the four levels, a thousand
// letters about the program, six prices at most, each with a name of forty
// letters at most and an amount, a row with no name left out, and from one
// to ten people on a fee); that a program is saved only with a name and
// at least one price that has a name; the sizes and the plainness a
// picture is tried at, the poster first and its small picture after, both
// or neither; the write itself (programWrites: the program whole, and its
// poster only where that changes); that either button saves the program
// whole, shown or hidden; and that nobody is told.
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import { ownWords } from './coach-desk.js';
import { isCoach } from './coaching.js';
import { PEOPLE_MAX, POSTER_MAX_CHARS, THUMB_MAX_CHARS, cleanProgram, programWrites } from './coaching-programs.js';
import { MOST_LABEL, MOST_TITLE, isAddress, soundCoaches, soundPrograms, wordOf } from './member-coaching.js';
import { MOST_SUMMARY } from './program-joining.js';
import { isMap, numberOf } from './record-kinds.js';

// ---- What the form reads ----

/**
 * Whether the member is a coach taking bookings, by their own record among
 * the coaches as it is read: only such a one writes a program.
 */
export const takesBookings = (coach, coachId) => isAddress(coachId) && isMap(coach) && isCoach(soundCoaches({ [coachId]: coach }), coachId);

/**
 * A coach's own program as its form opens on it, soundly read; null where
 * there is none — nothing kept, nothing with a title, or a key that cannot
 * stand in an address.
 *
 *   title, level, summary   as the program's page reads them
 *   options    its prices that have a name, [{ label, price }] — six at
 *              most, `price` 0 where none is set
 *   people     how many learn on one fee: 1, or 2 to 10
 *   hasPoster  whether it says it has a poster
 *   thumb      the small picture as it is kept, or null
 *   active     whether the members are shown it
 *   createdAt  the moment it was made; 0 where it names none
 */
export function storedProgram({ coachId, programId, program }) {
  if (!isAddress(coachId) || !isAddress(programId)) return null;
  const sound = soundPrograms({ [coachId]: { [programId]: program } });
  const p = Object.hasOwn(sound, coachId) && Object.hasOwn(sound[coachId], programId) ? sound[coachId][programId] : null;
  if (!p) return null;
  const people = Math.round(numberOf(program.people));
  return {
    title: p.title,
    level: p.level,
    summary: wordOf(program.summary, MOST_SUMMARY),
    options: p.options.map(o => ({ label: o.label, price: o.price })),
    people: people >= 2 && people <= PEOPLE_MAX ? people : 1,
    hasPoster: program.hasPoster === true,
    thumb: p.thumb,
    active: p.active,
    createdAt: p.createdAt,
  };
}

// ---- What is kept of what was typed ----

/**
 * A program as it is saved, from what a coach typed — { title, level,
 * summary, options: [{ label, price }], people }: V1's own shape
 * (cleanProgram), with the name, the words about the program and each
 * price's name cut between two letters first.
 */
export function programRecord(input) {
  const i = isMap(input) ? input : {};
  const rows = Array.isArray(i.options) ? i.options : [];
  return cleanProgram({
    title: ownWords(i.title, MOST_TITLE),
    level: i.level,
    summary: ownWords(i.summary, MOST_SUMMARY),
    options: rows.map(o => (isMap(o) ? { label: ownWords(o.label, MOST_LABEL), price: o.price } : { label: '', price: 0 })),
    people: i.people,
  });
}

/**
 * What a program still lacks before it can be saved (V1: programErrors):
 * 'title' — it has no name; 'options' — none of its prices has a name;
 * null where it lacks nothing.
 */
export function formMissing(input) {
  const record = programRecord(input);
  if (!record.title) return 'title';
  return record.options.length ? null : 'options';
}

// ---- A picture ----

/** The kinds a picture is written in, in V1's order: the one that keeps what a picture lets show through comes first. */
export const PICTURE_KINDS = ['webp', 'jpeg'];
/** How a poster is tried, one after the other until it fits: [the most its longer side is, in dots; how plainly it is written, 0 to 1]. V1's own. */
export const POSTER_TRIES = [[1400, 0.82], [1200, 0.78], [1000, 0.72], [800, 0.65]];
/** The same for the small picture a program's row shows. V1's own. */
export const THUMB_TRIES = [[360, 0.72], [280, 0.65], [200, 0.6]];

/** A picture of one of the two kinds, written out as the database keeps one. */
const PICTURE = /^data:image\/(?:webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Whether `v` is a picture as the steps here make one, no longer than `most` letters as it is written out. */
export const isPicture = (v, most) => typeof v === 'string' && v.length <= most && PICTURE.test(v);

/** Whether a small picture that is kept already would be taken again by the database as it stands. */
const staysKept = (v) => typeof v === 'string' && v.length <= THUMB_MAX_CHARS && v.startsWith('data:image/');

/**
 * A picked picture made small enough to keep, by V1's steps (shrink): of
 * each kind in turn, smaller and plainer until one is no longer than
 * `most`.
 *
 * `draw(px, quality, kind)` draws the picture with its longer side `px`
 * dots at most — never larger than it is — and answers with it written out
 * as a picture of that kind; or with null where the phone cannot write
 * that kind, whose other tries are then left out. What it throws is thrown
 * on: the picture could not be read.
 *
 * @param {(px: number, quality: number, kind: string) => Promise<string | null>} draw
 * @param {number[][]} tries
 * @param {number} most
 * @returns {Promise<{ ok: true, picture: string } | { ok: false, why: 'big' | 'bad' }>}
 *   'big': no try came out small enough; 'bad': what was drawn is no
 *   picture that can be kept, or the phone can write neither kind
 */
export async function shrinkPicture(draw, tries, most) {
  let written = false;
  for (const kind of PICTURE_KINDS) {
    for (const [px, quality] of tries) {
      const out = await draw(px, quality, kind);
      // This phone does not write the kind: on to the next.
      if (out === null) break;
      if (!isPicture(out, Infinity) || !out.startsWith(`data:image/${kind};`)) return { ok: false, why: 'bad' };
      written = true;
      if (out.length <= most) return { ok: true, picture: out };
    }
  }
  return { ok: false, why: written ? 'big' : 'bad' };
}

/**
 * A picked picture as a program keeps it: the poster and the small picture
 * of it, both or neither (V1: the «Зураг сонгох» of its form). `draw` is as
 * shrinkPicture takes it.
 *
 * @returns {Promise<{ ok: true, whole: string, small: string } | { ok: false, why: 'big' | 'bad' }>}
 */
export async function posterPictures(draw) {
  const whole = await shrinkPicture(draw, POSTER_TRIES, POSTER_MAX_CHARS);
  if (!whole.ok) return whole;
  const small = await shrinkPicture(draw, THUMB_TRIES, THUMB_MAX_CHARS);
  if (!small.ok) return small;
  return { ok: true, whole: whole.picture, small: small.picture };
}

// ---- The save ----

/**
 * What a change is sent through.
 *
 * @typedef {{ write: (writes: Record<string, unknown>) => Promise<unknown> }} FormIo
 */

/**
 * Save a program as its form holds it (V1: saveDraft, «Нийтлэх» and
 * «Нууцалж хадгалах»; store.saveCoachProgram): the program whole and,
 * where the poster changes, the poster, in one write. Nobody is told.
 *
 * `coach` and `program` are the coach's own record and what is kept at the
 * program's place, as the form reads them at the press. `fresh`: the form
 * is for a new program, and `programId` the key it was given when it
 * opened. `input` is what was typed — { title, level, summary, options:
 * [{ label, price }], people }. `poster` is what becomes of the poster:
 * undefined — it stays as it is kept; null — the program has none from now
 * on; { whole, small } — a new one, with the small picture of it. `show`:
 * whether the members are shown the program.
 *
 * @param {{ io: FormIo, coach: unknown, coachId: string, program: unknown, programId: string, fresh: boolean, input: unknown,
 *   poster?: { whole: string, small: string } | null, show: boolean, now: number }} input
 * @returns {Promise<{ ok: true, active: boolean, title: string }
 *   | { ok: false, why: 'not' | 'gone' | 'title' | 'options' | 'picture' | 'refused' }>}
 *   `active` and `title`: as the program was saved. 'not': the member is
 *   not a coach taking bookings; 'gone': the program to be changed is no
 *   longer there — or the key is none a program is kept under; 'title',
 *   'options': what it lacks (formMissing); 'picture': the new poster is
 *   none that can be kept; 'refused': the database did not take it
 */
export async function saveProgram({ io, coach, coachId, program, programId, fresh, input, poster, show, now }) {
  if (!takesBookings(coach, coachId) || !Number.isFinite(now) || !(now > 0)) return { ok: false, why: 'not' };
  const kept = storedProgram({ coachId, programId, program });
  // Nothing to change at the place, or no place a program is kept at.
  if (!kept && (fresh !== true || !isAddress(programId))) return { ok: false, why: 'gone' };
  const missing = formMissing(input);
  if (missing) return { ok: false, why: missing };
  if (poster !== undefined && poster !== null
    && !(isMap(poster) && isPicture(poster.whole, POSTER_MAX_CHARS) && isPicture(poster.small, THUMB_MAX_CHARS))) {
    return { ok: false, why: 'picture' };
  }
  const active = show === true;
  const record = programRecord(input);
  // What is at the place already stays the moment it was made at; left alone, it stays the poster it has too.
  const existing = kept && { createdAt: kept.createdAt, hasPoster: kept.hasPoster, thumb: staysKept(kept.thumb) ? kept.thumb : null };
  const picture = poster === undefined ? { poster: undefined } : poster === null ? { poster: null } : { poster: poster.whole, thumb: poster.small };
  try {
    await io.write(programWrites(coachId, programId, { ...record, active }, { ...picture, existing, now: Math.round(now) }));
  } catch {
    return { ok: false, why: 'refused' };
  }
  return { ok: true, active, title: record.title };
}
