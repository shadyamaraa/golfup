// What the step that books a lesson (16b · Хичээл захиалах) shows and
// says, worked out from the data alone so that it can be tested without a
// phone. The rules — whether the time can be taken, and for a lesson
// repeated week after week which of the weeks have a time to take — are
// the shared ones (@ubgolf/core/lesson-booking, over V1's own coaching.js);
// here they are turned into the step's rows and its words: what is asked
// for, what the coach is told, and what was booked read back.
import { CANCEL_HOURS, REPEAT_WEEKS } from '@ubgolf/core/coaching';
import { bookingOffer, coachPage } from '@ubgolf/core/lesson-booking';
import { isAddress } from '@ubgolf/core/member-coaching';
import type { PublicMember } from '../data/members.ts';
import { money } from '../i18n/money.ts';
import type { T } from '../play/list-model.ts';
import { initials, shortName } from '../play/names.ts';
import { wholeMoment, type Ctx, type Time } from './coach-model.ts';
import { lengthAndPrice, wholeName } from './coaching-model.ts';

// ---- What the shared rule answers with ----

type Offer = { time: Time; open: boolean; weeks: number; series: { start: number; time: Time | null }[] };

// ---- What the step has read ----

/**
 * What has been read so far, each as the database handed it over. What has
 * not answered yet is undefined; what answered with nothing is null.
 */
export type BookRead = {
  /** The coach's own record among the coaches. */
  coach?: unknown;
  /** Their member's record: null for one who has none. */
  member?: PublicMember | null;
  /** Their times. */
  slots?: unknown;
};

// ---- Rows ----

export type WeekRow = {
  key: string;
  /** «5-р сарын 23 · Бямба 10:00». */
  when: string;
  /** The coach has an open time of the same length then: it is one of those a press asks for. */
  ok: boolean;
  /** «сул» — with what that week costs, where it is not what the first week does — or «боломжгүй». */
  note: string;
  said: string;
};

export type RepeatChoice = { weeks: number; label: string; on: boolean };

export type BookView = {
  /** «Н. Баярсайхан»; «—» for a coach nobody can name. */
  coach: string;
  initials: string;
  /** The time that was pressed, said whole: «5-р сарын 16 · Бямба 10:00». */
  when: string;
  /** «60 мин · 80,000₮». */
  facts: string;
  /** Who and when, as a screen reader says it. */
  said: string;
  /** A member can take the time now. */
  open: boolean;
  /** How many weeks the lesson is asked for. */
  weeks: number;
  /** The same, as the field says it: «Зөвхөн энэ удаа», «Долоо хоног бүр — 4 удаа». */
  repeat: string;
  /** Every way of repeating it, the chosen one marked. */
  choices: RepeatChoice[];
  /** The weeks of a lesson that is repeated, the time pressed first; none for a lesson asked for once. */
  series: WeekRow[];
};

export type BookState =
  /** Not everything the step is drawn from has answered yet. */
  | { state: 'reading' }
  /** No such coach: the address names none, or one switched off, or one with no member's record. */
  | { state: 'none' }
  /** The time is the member's own to give: nobody books a lesson with themselves. */
  | { state: 'own' }
  /** The time is no longer to come: the coach withdrew it, or it has begun. */
  | { state: 'gone' }
  | { state: 'step'; view: BookView };

/** How a lesson repeated for so many weeks is said: «Зөвхөн энэ удаа», «Долоо хоног бүр — 4 удаа». */
const repeatLabel = (weeks: number, t: T) => (weeks > 1 ? t('coSeriesWeekly', { n: weeks }) : t('coSeriesOnce'));

/**
 * Where the step stands with what it has read. `weeks` is how many weeks
 * the member chose; anything that is none of V1's choices is once.
 */
export function bookState(read: BookRead, asked: { coachId: string; slotId: string; weeks: number }, ctx: Ctx): BookState {
  const { coachId, slotId } = asked;
  if (!isAddress(coachId) || !isAddress(slotId)) return { state: 'none' };
  if (read.coach === undefined || read.member === undefined) return { state: 'reading' };
  const { memberId, now, lang, t } = ctx;
  // Whether there is such a coach to book with is the coach's page's own say.
  const page = coachPage({ coach: read.coach, hasMember: !!read.member, slots: null, programs: null, coachId, memberId, now }) as { own: boolean } | null;
  if (!page) return { state: 'none' };
  if (page.own) return { state: 'own' };
  if (read.slots === undefined) return { state: 'reading' };
  const offer = bookingOffer({ slots: read.slots, slotId, weeks: asked.weeks, now }) as Offer | null;
  if (!offer) return { state: 'gone' };

  const coach = shortName(read.member);
  const when = wholeMoment(offer.time.start, now, lang);
  const facts = lengthAndPrice(offer.time.minutes, offer.time.price, t);
  return {
    state: 'step',
    view: {
      coach,
      initials: initials(read.member),
      when,
      facts,
      said: [coach, when, facts].join(', '),
      open: offer.open,
      weeks: offer.weeks,
      repeat: repeatLabel(offer.weeks, t),
      choices: (REPEAT_WEEKS as number[]).map(weeks => ({ weeks, label: repeatLabel(weeks, t), on: weeks === offer.weeks })),
      series: offer.weeks > 1 ? offer.series.map((week, i) => {
        const at = wholeMoment(week.start, now, lang);
        // A later week's time may cost something else: said where it does and a price is set.
        const other = week.time && week.time.price > 0 && week.time.price !== offer.time.price ? ` · ${money(week.time.price)}` : '';
        const note = week.time ? `${t('coSeriesFree')}${other}` : t('coSeriesNo');
        return { key: `${i}-${week.start}`, when: at, ok: !!week.time, note, said: `${at}, ${note}` };
      }) : [],
    },
  };
}

// ---- The press, in words ----

/** How the coach is paid, and until when the member can cancel by themselves: the line under the form, and under what was booked. */
export const bookNote = (t: T) => `${t('coPayNote')} ${t('coCancelRule', { h: CANCEL_HOURS })}`;

/**
 * The notice a coach is sent when a member books (V1: bookDialog): V1's
 * heading, and under it who, the first lesson and how long it is — and for
 * a lesson repeated, how many were booked. The member's whole name; the day
 * said whole, for the coach reads it on whatever day they open it (V1
 * writes «Маргааш»).
 */
export function bookNotice(member: PublicMember, booked: Time[], now: number, ctx: Pick<Ctx, 'lang' | 't'>): { title: string; body: string } | null {
  const { lang, t } = ctx;
  const first = booked[0];
  if (!first) return null;
  const series = booked.length > 1 ? ` · ${t('coSeriesNtf', { n: booked.length })}` : '';
  return { title: t('coNtfBooked'), body: `${wholeName(member)} · ${wholeMoment(first.start, now, lang)} · ${first.minutes} ${t('coMin')}${series}` };
}

/** Why nothing was booked: the shared rule's reasons, and this phone's own. */
export type BookWhy = 'not' | 'gone' | 'taken' | 'refused' | 'offline' | 'busy';

/** Why nothing was booked, as the line over the button says it. */
export function bookTrouble(why: BookWhy, t: T): string {
  if (why === 'offline') return t('offlineError');
  if (why === 'busy') return t('changePending');
  if (why === 'taken') return t('coJustTaken');
  if (why === 'gone') return t('coTimeGone');
  return t('coBookFailed');
}

// ---- What was booked, read back ----

export type BookedRow = {
  key: string;
  when: string;
  /** The lesson was booked. */
  ok: boolean;
  /** «60 мин · 80,000₮» for a lesson that was booked; «боломжгүй» for a week that was not. */
  note: string;
  said: string;
};

export type BookedView = {
  /** «3 хичээл захиалагдлаа. 1 нь боломжгүй байлаа.» for a lesson that was asked for week after week; '' for one asked for once. */
  count: string;
  /** Every week that was asked for, in order: the lessons booked, and the weeks that were not. */
  rows: BookedRow[];
};

/**
 * What a booking came to, as the step reads it back: V1's words for how
 * many lessons were booked and how many weeks were not (its toast), and
 * the weeks themselves.
 */
export function bookedView(out: { booked: Time[]; missed: number[] }, now: number, ctx: Pick<Ctx, 'lang' | 't'>): BookedView {
  const { lang, t } = ctx;
  const weeks = out.booked.length + out.missed.length;
  const rows = [
    ...out.booked.map(time => ({ start: time.start, ok: true, note: lengthAndPrice(time.minutes, time.price, t) })),
    ...out.missed.map(start => ({ start, ok: false, note: t('coSeriesNo') })),
  ].sort((a, b) => a.start - b.start || Number(b.ok) - Number(a.ok));
  return {
    count: weeks > 1
      ? [t('coBookedN', { n: out.booked.length }), out.missed.length ? t('coMissedN', { n: out.missed.length }) : ''].filter(Boolean).join(' ')
      : '',
    rows: rows.map((row, i) => {
      const when = wholeMoment(row.start, now, lang);
      return { key: `${i}-${row.start}`, when, ok: row.ok, note: row.note, said: `${when}, ${row.note}` };
    }),
  };
}
