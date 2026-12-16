// What the step that opens times (16d · Цаг нээх) shows and says, worked
// out from the data alone so that it can be tested without a phone. The
// rules — which times a day's shape comes to, which of those are left out,
// what is wrong with a shape — are the shared ones (@ubgolf/core/coach-desk,
// over V1's own coaching.js); here they are turned into the form as the
// coach fills it in, what its fields say, what a press would open read back
// before it is made, and what a press came to.
import { coachDesk, openingOffer, soundShape } from '@ubgolf/core/coach-desk';
import { GAP_MINUTES, REPEAT_WEEKS, SLOT_MINUTES, byDay, dayKey, momentOf } from '@ubgolf/core/coaching';
import type { DayShape } from '../data/desk-changes.ts';
import { WEEKDAY_SHORT, weekdayName } from '../i18n/dates.ts';
import type { T } from '../play/list-model.ts';
import { dayTitle, type Ctx } from './coach-model.ts';
import { clock } from './coaching-model.ts';

// ---- The form ----

/**
 * The day as the coach fills it in: the day ('YYYY-MM-DD') and its hours
 * ('HH:MM') on the phone's own calendar and clock, how long a lesson is,
 * the rest between two, lunch (both hours, or '' for each), and for how
 * many weeks the day is repeated — 0 for this day alone. `days` are the
 * weekdays the coach marked, 0 Sunday … 6 Saturday; null until one is
 * touched.
 */
export type OpenForm = {
  date: string; from: string; to: string; minutes: number; gap: number; lunchFrom: string; lunchTo: string; weeks: number; days: number[] | null;
};

/** What a phone keeps of a day once its times are opened: the hours, the length, the rest and lunch — not the day, nor its repeating (V1: keepForm). */
export type KeptShape = Pick<OpenForm, 'from' | 'to' | 'minutes' | 'gap' | 'lunchFrom' | 'lunchTo'>;

/** «9:30» as the clock's panel knows an hour: «09:30». */
const twoFigures = (time: string) => (/^\d:\d{2}$/.test(time) ? `0${time}` : time);

/**
 * The form as the step opens with it: tomorrow (V1), and the hours, the
 * length, the rest and lunch of the day this phone opened last — read
 * soundly, so that whatever was kept the form holds what its fields can —
 * or of the day every form starts from. `now` is the moment the step is
 * opened at.
 */
export function startForm(kept: unknown, now: number): OpenForm {
  const d = new Date(now);
  const shape = soundShape(kept) as KeptShape;
  return {
    date: dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()),
    from: twoFigures(shape.from), to: twoFigures(shape.to), minutes: shape.minutes, gap: shape.gap,
    lunchFrom: twoFigures(shape.lunchFrom), lunchTo: twoFigures(shape.lunchTo),
    weeks: 0, days: null,
  };
}

/** The weekday of a day on the phone's own calendar, 0 Sunday … 6 Saturday; null for what is no day. */
function weekdayOf(date: string): number | null {
  const noon = momentOf(date, '12:00');
  return Number.isFinite(noon) ? new Date(noon).getDay() : null;
}

/**
 * The weekdays a repeated day is opened on: those the coach marked — or,
 * until one is touched, the weekday of the day chosen, whichever day that
 * is by then (V1).
 */
export function markedDays(form: OpenForm): number[] {
  if (form.days) return form.days;
  const own = weekdayOf(form.date);
  return own === null ? [] : [own];
}

/** A weekday pressed: marked where it was not, and no longer where it was. From then on the marks are the coach's own. */
export function toggleDay(form: OpenForm, day: number): OpenForm {
  const marked = markedDays(form);
  return { ...form, days: marked.includes(day) ? marked.filter(d => d !== day) : [...marked, day].sort((a, b) => a - b) };
}

/** Lunch taken out of the day, both hours. */
export const clearLunch = (form: OpenForm): OpenForm => ({ ...form, lunchFrom: '', lunchTo: '' });

/** The day as the shared rule takes it: the weekdays are read only where the day is repeated. */
export const shapeOf = (form: OpenForm): DayShape => ({
  date: form.date, from: form.from, to: form.to, minutes: form.minutes, gap: form.gap, lunchFrom: form.lunchFrom, lunchTo: form.lunchTo,
  weeks: form.weeks, days: form.weeks ? markedDays(form) : [],
});

/** What the phone keeps of the day once its times are opened. */
export const keptShape = (form: OpenForm): KeptShape => ({
  from: form.from, to: form.to, minutes: form.minutes, gap: form.gap, lunchFrom: form.lunchFrom, lunchTo: form.lunchTo,
});

// ---- What the step has read ----

/** What has been read so far, each as the database handed it over. What has not answered yet is undefined; what answered with nothing is null. */
export type OpenRead = {
  /** The member's own record among the coaches. */
  coach?: unknown;
  /** Their times, from an hour back on: every one of them, for a time is opened only where none is in its way. */
  slots?: unknown;
};

// ---- What the step shows ----

export type Choice = { value: number; label: string; on: boolean };

/** What a press would open, read back before it is made. */
export type Will = {
  /** «12 цаг нээгдэнэ.» */
  count: string;
  /** «3 нь өнгөрсөн эсвэл давхцсан тул орхигдоно.»; '' where none is left out. */
  skipped: string;
  /** The first days, each with its times: «10:00 · 11:10 · 12:20». */
  days: { day: string; title: string; times: string }[];
  /** «ба өөр 9 өдөр»; '' where every day is listed. */
  more: string;
  said: string;
};

export type OpenView = {
  /** Today on the phone's own calendar: the first day that can be chosen. */
  today: string;
  /** The day, as its field says it: «Маргааш · Бямба»; null for what is no day. */
  dateLabel: string | null;
  /** Lunch's two hours as their fields say them; null for one not given. */
  lunchFrom: string | null;
  lunchTo: string | null;
  /** Either of lunch's hours is given: there is something to clear. */
  lunch: boolean;
  /** How long a lesson is: «60 мин», «30 мин», the longer first (V1). */
  lengths: Choice[];
  /** The rest between two lessons: «Завсарлагагүй», «5 мин» … */
  gaps: Choice[];
  /** The one of those that is chosen, as its field says it. */
  gapLabel: string;
  /** For how long the day is repeated: «Давтахгүй — зөвхөн энэ өдөр», «4 долоо хоног (1 сар)» … */
  repeats: Choice[];
  /** The one of those that is chosen, as its field says it. */
  repeatLabel: string;
  /** The weekdays, Monday first, each in two letters and said whole; null where the day is not repeated. */
  weekdays: (Choice & { said: string })[] | null;
  /** What a press would open; null where it would open nothing. */
  will: Will | null;
  /** Why a press would open nothing, in words; null where it would open something. */
  problem: string | null;
};

export type OpenState =
  /** Not everything the step is drawn from has answered yet. */
  | { state: 'reading' }
  /** The member is not a coach taking bookings. */
  | { state: 'none' }
  | { state: 'step'; view: OpenView };

/** The days read back with their times; of a day repeated for weeks, the first few. */
const WILL_DAYS = 3;
/** Monday first, as the calendar's panel has the week. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** «4 долоо хоног (1 сар)»: V1's words for how long a day is repeated — every fourth week is said in months too. */
export function weeksText(weeks: number, t: T): string {
  return t('coWeeks', { n: weeks }) + (weeks % 4 === 0 ? ` (${t('coMonths', { n: weeks / 4 })})` : '');
}

type Offer =
  | { ok: true; slots: { id: string; start: number; minutes: number; price: number }[]; past: number; overlap: number }
  | { ok: false; why: OfferWhy; past?: number; overlap?: number };
type OfferWhy = 'not' | 'day' | 'minutes' | 'time' | 'range' | 'many' | 'lunch' | 'none';

const PROBLEM = {
  day: 'coNeedDay', minutes: 'coErrTime', time: 'coErrTime', range: 'coErrRange', many: 'coErrMany', lunch: 'coErrLunch', none: 'coNothingOpened',
} as const;

/**
 * Where the step stands with what it has read and what the coach has filled
 * in. There is no step as soon as the member's own record among the coaches
 * says so; the form waits for their times too, for what a press would open
 * is told by the times already there.
 */
export function openState(read: OpenRead, form: OpenForm, ctx: Ctx): OpenState {
  if (read.coach === undefined) return { state: 'reading' };
  const { memberId, now, lang, t } = ctx;
  const own = { coach: read.coach, coachId: memberId, now };
  if (!coachDesk({ ...own, slots: null, bookings: null, changes: null, programs: null, enrollments: null })) return { state: 'none' };
  if (read.slots === undefined) return { state: 'reading' };

  const offer = openingOffer({ ...own, slots: read.slots, shape: shapeOf(form) }) as Offer;
  let will: Will | null = null;
  if (offer.ok) {
    const days = (byDay(offer.slots) as { day: string; slots: { start: number }[] }[]).map(d => ({
      day: d.day, title: dayTitle(d.day, d.slots[0].start, now, lang, t), times: d.slots.map(s => clock(s.start)).join(' · '),
    }));
    const left = offer.past + offer.overlap;
    const count = t('coWillOpen', { n: offer.slots.length });
    const skipped = left > 0 ? t('coWillSkip', { n: left }) : '';
    const listed = days.slice(0, WILL_DAYS);
    const more = days.length > WILL_DAYS ? t('coMoreDays', { n: days.length - WILL_DAYS }) : '';
    will = { count, skipped, days: listed, more, said: [count, skipped, ...listed.map(d => `${d.title}: ${d.times}`), more].filter(Boolean).join(' ') };
  }

  const noon = momentOf(form.date, '12:00');
  const marked = markedDays(form);
  const minText = (m: number) => `${m} ${t('coMin')}`;
  const gaps = (GAP_MINUTES as number[]).map(m => ({ value: m, label: m ? minText(m) : t('coGapNone'), on: m === form.gap }));
  const repeats = [0, ...(REPEAT_WEEKS as number[])].map(weeks => ({ value: weeks, label: weeks ? weeksText(weeks, t) : t('coRepeatNone'), on: weeks === form.weeks }));
  return {
    state: 'step',
    view: {
      today: dayKey(now),
      dateLabel: Number.isFinite(noon) ? dayTitle(form.date, noon, now, lang, t) : null,
      lunchFrom: form.lunchFrom || null,
      lunchTo: form.lunchTo || null,
      lunch: !!(form.lunchFrom || form.lunchTo),
      lengths: [...(SLOT_MINUTES as number[])].reverse().map(m => ({ value: m, label: minText(m), on: m === form.minutes })),
      gaps,
      gapLabel: gaps.find(g => g.on)?.label ?? t('coGapNone'),
      repeats,
      repeatLabel: repeats.find(r => r.on)?.label ?? t('coRepeatNone'),
      weekdays: form.weeks ? WEEK.map(day => ({ value: day, label: WEEKDAY_SHORT[lang][day], said: weekdayName(day, lang), on: marked.includes(day) })) : null,
      will,
      // That the member is no coach is the state's to say, not a line over the button.
      problem: offer.ok ? null : t(offer.why === 'not' ? 'coSaveFailed' : PROBLEM[offer.why]),
    },
  };
}

// ---- The press, in words ----

/** Why no time was opened: the shared rule's reasons, and this phone's own. */
export type OpenWhy = OfferWhy | 'refused' | 'offline' | 'busy';

/** Why no time was opened, as the line over the button says it. */
export function openTrouble(why: OpenWhy, t: T): string {
  if (why === 'offline') return t('offlineError');
  if (why === 'busy') return t('changePending');
  if (why === 'not' || why === 'refused') return t('coSaveFailed');
  return t(PROBLEM[why]);
}

/**
 * What the desk says once the times are opened (V1's toast): how many, and
 * how many of those the shape named were left out because they had begun
 * or lay across a time already there.
 */
export function openedLine(out: { opened: unknown[]; past: number; overlap: number }, t: T): string {
  const left = out.past + out.overlap;
  return t('coOpened', { n: out.opened.length }) + (left > 0 ? ` ${t('coSkipped', { n: left })}` : '');
}
