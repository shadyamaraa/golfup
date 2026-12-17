// What the form for a coach's own words (16d · Миний танилцуулга) holds and
// says, worked out from the data alone so that it can be tested without a
// phone: what the coach's record says of them when the form opens, each
// field as it is typed into, whether a save would change anything, and why
// a save was not made. What is saved — the words cut to the lengths the
// database holds them to, a price as a whole number — is the shared rule's
// to say (@ubgolf/core/coach-desk: saveProfile, over V1's own cleanProfile).
import { coachDesk, ownWords } from '@ubgolf/core/coach-desk';
import { cleanProfile } from '@ubgolf/core/coaching';
import { MOST_BIO } from '@ubgolf/core/lesson-booking';
import { MOST_PLACE } from '@ubgolf/core/member-coaching';
import type { T } from '../play/list-model.ts';
import { amountFigures, noteLine } from './coach-model.ts';

/** What a coach says of themselves as their record keeps it: a price is 0 where none is set. */
export type Words = { bio: string; place: string; price30: number; price60: number };

/** The same as the form holds it — every field as it is typed, a price in figures, '' for none. */
export type WordsForm = { bio: string; place: string; price60: string; price30: string };

/** The most figures a price is kept in: the largest the database keeps has eight. */
export const PRICE_FIGURES = 8;

/**
 * The most each field lets in as it is typed or pasted, before anything is
 * dropped from it — the field's own limit, which the phone keeps: the
 * coach's own words and the place as long as the database holds them, a
 * price twice its eight figures. A price pasted with its commas, its
 * spaces, its möngö or the currency's name has to reach `withChange` whole:
 * cut short by the phone first, it would lose its last figures and be left
 * a smaller price that looks right.
 */
export const TYPED_MOST = { bio: MOST_BIO, place: MOST_PLACE, price: PRICE_FIGURES * 2 } as const;

/**
 * What the member's own record among the coaches says of them, soundly
 * read; null where they are not a coach taking bookings. `now` is the
 * moment it is read at.
 */
export function readWords(coach: unknown, coachId: string, now: number): Words | null {
  const desk = coachDesk({ coach, coachId, slots: null, bookings: null, changes: null, programs: null, enrollments: null, now }) as { profile: Words } | null;
  return desk ? { ...desk.profile } : null;
}

const figuresOf = (price: number) => (price > 0 ? String(price) : '');

/** The form as it opens on a record: its words as they are kept, and a price that is set in figures. */
export const openForm = (base: Words): WordsForm => ({
  bio: base.bio, place: base.place, price60: figuresOf(base.price60), price30: figuresOf(base.price30),
});

/**
 * A field typed into, or pasted into: the place stays on one line — a
 * line's end becomes a space — and a price keeps its figures in whole
 * tögrög and nothing else (a part of a tögrög pasted with it is left out:
 * `amountFigures`), eight of them at most. The words and the place are
 * held to the most their fields let in, a letter never cut in two.
 */
export function withChange(form: WordsForm, part: Partial<WordsForm>): WordsForm {
  const next = { ...form, ...part };
  const cut = (text: string, most: number) => {
    let out = '';
    for (const letter of text) {
      if (out.length + letter.length > most) break;
      out += letter;
    }
    return out;
  };
  const figures = (text: string) => amountFigures(text).slice(0, PRICE_FIGURES);
  return {
    bio: cut(next.bio, TYPED_MOST.bio), place: cut(noteLine(next.place), TYPED_MOST.place),
    price60: figures(next.price60), price30: figures(next.price30),
  };
}

/** What a save of the form would keep, as the shared rule cuts it. */
export function wordsOf(form: WordsForm): Words {
  return cleanProfile({
    bio: ownWords(form.bio, MOST_BIO), place: ownWords(form.place, MOST_PLACE), price30: form.price30, price60: form.price60,
  }) as Words;
}

/** Whether a save would keep anything other than the record the form opened on. */
export function isChanged(base: Words, form: WordsForm): boolean {
  const next = wordsOf(form);
  return next.bio !== base.bio || next.place !== base.place || next.price30 !== base.price30 || next.price60 !== base.price60;
}

/** Why the words were not saved: the shared rule's reasons, and this phone's own. */
export type WordsWhy = 'not' | 'refused' | 'offline' | 'busy';

/** Why they were not saved, as the line under the header says it. */
export function wordsTrouble(why: WordsWhy, t: T): string {
  if (why === 'offline') return t('offlineError');
  if (why === 'busy') return t('changePending');
  return t('coSaveFailed');
}
