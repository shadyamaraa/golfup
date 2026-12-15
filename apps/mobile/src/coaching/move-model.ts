// What the step that moves a lesson (16b · Хичээлийн цаг солих) shows and
// says, worked out from the data alone so that it can be tested without a
// phone. The rules — which lesson it is and whether it can be moved, the
// coach's open times it can go to, whether it goes at once or the coach is
// asked — are the shared ones (@ubgolf/core/lesson-booking, over V1's own
// coaching.js); here they are turned into the step's rows and its words:
// what the member has chosen, what a press would do, what the coach is
// told, and what was done read back.
import { dayKey, momentOf } from '@ubgolf/core/coaching';
import { lessonToMove, lostTime, moveOffer } from '@ubgolf/core/lesson-booking';
import { isAddress } from '@ubgolf/core/member-coaching';
import type { PublicMember } from '../data/members.ts';
import type { T } from '../play/list-model.ts';
import { initials, shortName } from '../play/names.ts';
import { dayTitle, wholeMoment, type Ctx, type Time } from './coach-model.ts';
import { clock, lengthAndPrice, wholeName, type HubLesson } from './coaching-model.ts';

// ---- What the step has read ----

/**
 * What has been read so far, each as the database handed it over. What has
 * not answered yet is undefined; what answered with nothing is null.
 */
export type MoveRead = {
  /** The member's own lessons. */
  lessons?: unknown;
  /** The coach's times. */
  slots?: unknown;
  /** The request kept for this lesson; null for none. */
  change?: unknown;
  /** The coach's member's record: null for one who has none. */
  member?: PublicMember | null;
};

// ---- What the member has chosen ----

/**
 * One of the coach's open times (`pick`, its key), or a day and an hour to
 * ask for ('YYYY-MM-DD' and 'HH:MM' on the phone's own calendar and clock;
 * '' for none yet) — never both: choosing the one lets go of the other, as
 * on V1's page.
 */
export type MoveForm = { pick: string | null; date: string; time: string };
export const NOTHING_CHOSEN: MoveForm = { pick: null, date: '', time: '' };

/** The hours a request can name, each with its minutes in tens: from six in the morning to eleven at night. */
export const ASK_HOURS = Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(2, '0'));

export const pickTime = (slotId: string): MoveForm => ({ pick: slotId, date: '', time: '' });
export const pickDay = (form: MoveForm, date: string): MoveForm => ({ pick: null, date, time: form.time });
export const pickHour = (form: MoveForm, time: string): MoveForm => ({ pick: null, date: form.date, time });

// ---- Rows ----

/** The lesson the step is about, as its head says it. */
export type LessonHead = {
  /** «Н. Баярсайхан»; «—» for a coach nobody can name. */
  coach: string;
  initials: string;
  /** When the lesson is now, said whole: «5-р сарын 18 · Даваа 10:00». */
  when: string;
  /** «60 мин · 80,000₮». */
  facts: string;
  /** Who and when, as a screen reader says it. */
  said: string;
};

export type MoveCell = {
  id: string;
  /** «10:00», on the phone's clock. */
  time: string;
  /** «60 мин · 80,000₮». */
  facts: string;
  /** It is the time the member chose. */
  on: boolean;
  /** The cell as a screen reader says it, its day with it. */
  said: string;
};

export type MoveDay = { day: string; title: string; times: MoveCell[] };

export type MoveView = {
  /** The lesson as the shared rule has it: what the change is made with. */
  lesson: HubLesson;
  /** The coach's open times the lesson can go to, day by day; none where the coach has none open. */
  days: MoveDay[];
  /**
   * The open time the member chose is no longer one to take — somebody has
   * it ('taken'), or it is no longer to come ('gone'): the step lets go of
   * it and says so.
   */
  lost: 'taken' | 'gone' | null;
  /** The day asked for, as its field says it: «5-р сарын 20 · Лхагва»; null for none yet. */
  dateLabel: string | null;
  /** The hour asked for: «14:00»; null for none yet. */
  timeLabel: string | null;
  /** Today on the phone's own calendar: the first day that can be asked for. */
  today: string;
  /** What a press would do: move the lesson at once, or leave the coach a request. */
  as: 'move' | 'ask';
  /** What is handed to the change: the open time chosen, or the moment asked for; null while neither is whole. */
  to: { slotId: string } | { start: number } | null;
  /** What stands in the way of a press: nothing whole is chosen, or the moment is one that cannot be asked for. */
  problem: 'need' | 'time' | null;
};

export type MoveState =
  /** Not everything the step is drawn from has answered yet. */
  | { state: 'reading' }
  /** No such lesson still to come on the member's own list. */
  | { state: 'none' }
  /** The coach withdrew the lesson's time: there is nothing to move. */
  | { state: 'gone'; head: LessonHead }
  /** A request to move it waits on the coach: `line` says for when. */
  | { state: 'pending'; head: LessonHead; line: string }
  | { state: 'step'; head: LessonHead; view: MoveView };

type Offer = { direct: boolean; days: { day: string; times: Time[] }[] };

/**
 * Where the step stands with what it has read and what the member has
 * chosen. `late`: a press was told that the lesson can no longer be moved
 * without asking — from then on the step offers a request only, whatever
 * minute its own clock is drawn at.
 */
export function moveState(
  read: MoveRead, asked: { coachId: string; slotId: string; form: MoveForm; late: boolean }, ctx: Ctx,
): MoveState {
  const { coachId, slotId, form } = asked;
  if (!isAddress(coachId) || !isAddress(slotId)) return { state: 'none' };
  if (read.lessons === undefined) return { state: 'reading' };
  const { now, lang, t } = ctx;
  const whole = read.slots !== undefined && read.change !== undefined && read.member !== undefined;
  // Whether there is such a lesson is the member's own list's to say, whatever else has answered.
  const lesson = lessonToMove({
    lessons: read.lessons, slots: whole ? read.slots : null, change: whole ? read.change : null, coachId, slotId, now,
  }) as HubLesson | null;
  if (!lesson) return { state: 'none' };
  if (!whole) return { state: 'reading' };

  const coach = shortName(read.member);
  const when = wholeMoment(lesson.start, now, lang);
  const facts = lengthAndPrice(lesson.minutes, lesson.price, t);
  const head: LessonHead = { coach, initials: initials(read.member), when, facts, said: [coach, when, facts].join(', ') };
  if (lesson.gone) return { state: 'gone', head };
  if (lesson.want !== null) return { state: 'pending', head, line: t('coMovePending', { w: wholeMoment(lesson.want, now, lang) }) };

  const offer = moveOffer({ slots: read.slots, lesson, now }) as Offer;
  const open = offer.days.flatMap(d => d.times);
  const picked = form.pick !== null ? open.find(s => s.id === form.pick) ?? null : null;
  const lost = form.pick !== null && !picked ? lostTime({ slots: read.slots, slotId: form.pick, now }) as 'taken' | 'gone' : null;
  // A day and an hour count only where no open time is chosen, and only together.
  const typed = momentOf(form.date, form.time);
  const want = picked ? picked.start : Number.isFinite(typed) ? typed : null;
  // Each half is said only where it is one a moment can be made of: what the fields show is what a press would send.
  const noon = momentOf(form.date, '12:00');
  const isHour = Number.isFinite(momentOf('2000-01-01', form.time));
  return {
    state: 'step',
    head,
    view: {
      lesson,
      days: offer.days.map((d) => {
        const title = dayTitle(d.day, d.times[0].start, now, lang, t);
        return {
          day: d.day,
          title,
          times: d.times.map((s) => {
            const time = clock(s.start);
            const what = lengthAndPrice(s.minutes, s.price, t);
            return { id: s.id, time, facts: what, on: s.id === picked?.id, said: [title, time, what].join(', ') };
          }),
        };
      }),
      lost,
      dateLabel: Number.isFinite(noon) ? dayTitle(form.date, noon, now, lang, t) : null,
      timeLabel: isHour ? form.time : null,
      today: dayKey(now),
      // At once only onto an open time, and only while the member may still cancel the lesson (V1).
      as: picked && offer.direct && !asked.late ? 'move' : 'ask',
      to: picked ? { slotId: picked.id } : want !== null ? { start: want } : null,
      problem: want === null ? 'need' : !(want > now) || want === lesson.start ? 'time' : null,
    },
  };
}

// ---- The press, in words ----

/** What stands in the way of a press, as the line over the button says it (V1's two toasts). */
export const problemText = (problem: 'need' | 'time', t: T) => t(problem === 'need' ? 'coMoveNeed' : 'coErrTime');

/**
 * The notice a coach is sent when a member moves a lesson or asks them to
 * (V1: changeDialog): V1's heading, and under it who, and from when to
 * when — the member's whole name, and both days said whole, for the coach
 * reads it on whatever day they open it (V1 writes «Маргааш»).
 */
export function moveNotice(
  member: PublicMember, lesson: HubLesson, did: 'moved' | 'asked', start: number, now: number, ctx: Pick<Ctx, 'lang' | 't'>,
): { title: string; body: string } {
  const { lang, t } = ctx;
  return {
    title: t(did === 'moved' ? 'coNtfMoved' : 'coNtfAsk'),
    body: `${wholeName(member)}: ${wholeMoment(lesson.start, now, lang)} → ${wholeMoment(start, now, lang)}`,
  };
}

/** Why a lesson was not moved, or the coach not asked: the shared rule's reasons, and this phone's own. */
export type MoveWhy = 'not' | 'time' | 'late' | 'gone' | 'taken' | 'refused' | 'offline' | 'busy';

/** Why it was not done, as the line over the button says it. */
export function moveTrouble(why: MoveWhy, t: T): string {
  if (why === 'offline') return t('offlineError');
  if (why === 'busy') return t('changePending');
  if (why === 'time') return t('coErrTime');
  if (why === 'late') return t('coMoveLate');
  if (why === 'taken') return t('coJustTaken');
  if (why === 'gone') return t('coTimeGone');
  return t('coMoveFailed');
}

// ---- What was done, read back ----

export type MovedView = {
  /** «Цаг солигдлоо», or «Хүсэлт илгээгдлээ». */
  title: string;
  /** When the lesson was — and, after a request, still is — said whole. */
  from: string;
  /** When the lesson is now, or the moment asked for, said whole. */
  to: string;
  /** «60 мин · 80,000₮» of the time the lesson was moved to; '' for a request. */
  facts: string;
  /** What happens next, for a request: the coach has it, and the time changes once they agree. '' for a lesson moved. */
  note: string;
  said: string;
};

/** What a press came to, as the step reads it back (V1's toasts, and what they are about): from when, to when. */
export function movedView(
  out: { did: 'moved'; start: number; minutes: number; price: number } | { did: 'asked'; start: number },
  lesson: HubLesson, now: number, ctx: Pick<Ctx, 'lang' | 't'>,
): MovedView {
  const { lang, t } = ctx;
  const from = wholeMoment(lesson.start, now, lang);
  const to = wholeMoment(out.start, now, lang);
  const title = t(out.did === 'moved' ? 'coMoved' : 'coMoveSent');
  const facts = out.did === 'moved' ? lengthAndPrice(out.minutes, out.price, t) : '';
  const note = out.did === 'asked' ? t('coMoveAsk') : '';
  return { title, from, to, facts, note, said: [title, `${from} → ${to}`, facts, note].filter(Boolean).join(', ') };
}
