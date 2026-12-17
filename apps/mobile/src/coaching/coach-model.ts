// What a coach's own page (16b) shows, worked out from the data alone so
// that it can be tested without a phone. The rules — whether there is such
// a coach to show, their programs and the order they come in, their times
// to come day by day and which of those a member can take — are the shared
// ones (@ubgolf/core/lesson-booking, over V1's own coaching.js and
// coaching-programs.js); here they are turned into the page's rows and its
// words. The words a day and a time are said with are the two steps' too
// (book-model.ts, move-model.ts).
import { coachPage } from '@ubgolf/core/lesson-booking';
import { isAddress } from '@ubgolf/core/member-coaching';
import type { PublicMember } from '../data/members.ts';
import { dayAndHour, dayHeading, daysAway, wholeDay, type Lang } from '../i18n/dates.ts';
import { money } from '../i18n/money.ts';
import type { T } from '../play/list-model.ts';
import { initials, shortName } from '../play/names.ts';
import { clock, lengthAndPrice, programLine, type HubProgram, type ProgramRow } from './coaching-model.ts';

// ---- What the shared rule answers with ----

/** A time as the shared rules list it. */
export type Time = { id: string; start: number; minutes: number; price: number };
type RulePage = {
  own: boolean; place: string; prices: { minutes: number; price: number }[]; bio: string; programs: HubProgram[];
  days: { day: string; times: (Time & { free: boolean })[] }[];
};

// ---- Words the page and the two steps share ----

export type Ctx = { memberId: string; now: number; lang: Lang; t: T };

/**
 * A day's title over its times: «Өнөөдөр · Баасан», «Маргааш · Бямба», and
 * from then on the day said whole — «5-р сарын 18 · Даваа», with its year
 * when that is another one. `day` is the day on the phone's own calendar,
 * `start` a moment of it.
 */
export function dayTitle(day: string, start: number, now: number, lang: Lang, t: T): string {
  const today = new Date(now);
  const away = daysAway(day, today);
  return away === 0 || away === 1 ? dayHeading(day, today, { today: t('today'), tomorrow: t('tomorrow') }, lang) : wholeDay(start, today, lang);
}

/** A moment said whole: «5-р сарын 18 · Даваа 10:00». A step and its notice say a lesson's time this way. */
export const wholeMoment = (ms: number, now: number, lang: Lang) => dayAndHour(ms, new Date(now), lang);

/**
 * A note for a coach as it is sent: on one line, as V1's field has it — a
 * line's end becomes a space. The shared rule cuts it to its length.
 */
export const noteLine = (text: string) => text.replace(/\s*[\r\n]+\s*/g, ' ');

/**
 * The figures of an amount of money as it is typed or pasted — whole
 * tögrög, as a price is kept. A part of a tögrög, the one or two figures
 * after the last dot or comma («50,000.00»), is left out before the commas,
 * the spaces and the currency's name are: fifty thousand pasted with its
 * möngö is fifty thousand, as V1 keeps it, and not five million. Three
 * figures after a dot or a comma are thousands («1.200.000»). Nothing is
 * ever put in that was not typed.
 */
export const amountFigures = (text: string) => text.replace(/[.,]\d{1,2}(?=\D*$)/, '').replace(/\D/g, '');

/** «30 мин 50,000₮ · 60 мин 80,000₮», or that the price is to be asked. */
export const pricesLine = (prices: { minutes: number; price: number }[], t: T) => prices.map(p => `${p.minutes} ${t('coMin')} ${money(p.price)}`).join(' · ') || t('coPriceAsk');

// ---- What the page has read ----

/**
 * What has been read so far, each as the database handed it over. What has
 * not answered yet is undefined; what answered with nothing is null.
 */
export type CoachRead = {
  /** The coach's own record among the coaches. */
  coach?: unknown;
  /** Their member's record: null for one who has none. */
  member?: PublicMember | null;
  /** Their times. */
  slots?: unknown;
  /** Their programs. */
  programs?: unknown;
};

// ---- Rows ----

export type TimeCell = {
  id: string;
  /** «10:00», on the phone's clock. */
  time: string;
  /** «60 мин · 80,000₮» for a time that can be taken; «Захиалагдсан» for one that cannot. */
  facts: string;
  /** A member can take it: open, and not across a lesson somebody has. */
  free: boolean;
  /** The cell as a screen reader says it, its day with it. */
  said: string;
};

export type DayRow = { day: string; title: string; times: TimeCell[] };

export type CoachView = {
  /** The member looking is this coach: the way to their own desk is shown, and no time is to be pressed. */
  own: boolean;
  /** «Н. Баярсайхан»; «—» for a coach nobody can name. */
  name: string;
  initials: string;
  /** Where they teach; '' where they have not said. */
  place: string;
  /** «30 мин 50,000₮ · 60 мин 80,000₮», or that the price is to be asked. */
  prices: string;
  /** The page's head as a screen reader says it. */
  said: string;
  /** What the coach says of themselves, line by line as they wrote it; '' for nothing. */
  bio: string;
  programs: ProgramRow[];
  /** Their times still to come, day by day. */
  days: DayRow[];
};

export type CoachState =
  /** Not everything the page is drawn from has answered yet. */
  | { state: 'reading' }
  /** No such coach to show: the address names none, or one switched off, or one with no member's record. */
  | { state: 'none' }
  | { state: 'page'; page: CoachView };

/**
 * What a coach wrote of themselves, as it is drawn: each line without the
 * space around it, and no more than one empty line between two — however
 * many there are in what was written.
 */
export function bioLines(bio: string): string {
  return bio.split(/\r\n|\r|\n/).map(line => line.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Where the page stands with what it has read. There is no such coach as
 * soon as the coach's own record and their member's record tell so; the
 * page itself waits for their times and programs too, so that it is not
 * drawn one way and a moment later another.
 */
export function coachState(read: CoachRead, coachId: string, ctx: Ctx): CoachState {
  if (!isAddress(coachId)) return { state: 'none' };
  if (read.coach === undefined || read.member === undefined) return { state: 'reading' };
  const whole = read.slots !== undefined && read.programs !== undefined;
  const { memberId, now, lang, t } = ctx;
  const page = coachPage({
    coach: read.coach, hasMember: !!read.member, slots: whole ? read.slots : null, programs: whole ? read.programs : null, coachId, memberId, now,
  }) as RulePage | null;
  if (!page) return { state: 'none' };
  if (!whole) return { state: 'reading' };

  const name = shortName(read.member);
  const prices = pricesLine(page.prices, t);
  return {
    state: 'page',
    page: {
      own: page.own,
      name,
      initials: initials(read.member),
      place: page.place,
      prices,
      said: [name, page.place, prices].filter(Boolean).join(', '),
      bio: bioLines(page.bio),
      // The page is one coach's: a program's row does not say whose it is again.
      programs: page.programs.map(p => programLine(p, '', t)),
      days: page.days.map((d) => {
        const title = dayTitle(d.day, d.times[0].start, now, lang, t);
        return {
          day: d.day,
          title,
          times: d.times.map((s) => {
            const time = clock(s.start);
            const facts = s.free ? lengthAndPrice(s.minutes, s.price, t) : t('coTaken');
            return { id: s.id, time, facts, free: s.free, said: [title, time, facts].join(', ') };
          }),
        };
      }),
    },
  };
}
