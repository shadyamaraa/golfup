// What the coaching page (16 · Дасгалжуулагч) shows, worked out from the
// data alone so that it can be tested without a phone. The rules — which
// lessons are still to come and what can be done with each, the programs
// asked for and on offer, the coaches and the order they come in — are the
// shared ones (@ubgolf/core/member-coaching, over V1's own coaching.js and
// coaching-programs.js); here they are turned into what the page still has
// to read, its rows and its words.
import { coachingHub, hubNeeds } from '@ubgolf/core/member-coaching';
import type { PublicMember } from '../data/members.ts';
import { briefMoment, dayAndHour, type Lang } from '../i18n/dates.ts';
import { money } from '../i18n/money.ts';
import type { T } from '../play/list-model.ts';
import { initials, shortName } from '../play/names.ts';
import { drawable } from '../play/tournament-model.ts';

// ---- What the shared rule answers with ----

export type HubLesson = {
  key: string; coachId: string | null; slotId: string | null; start: number; minutes: number; price: number;
  /** The coach withdrew the time and the entry was left behind. */
  gone: boolean;
  /** The moment the member asked to move it to, or null. */
  want: number | null;
  /** Whether the member may still cancel it themselves. */
  mayCancel: boolean;
};
export type Level = 'all' | 'beginner' | 'intermediate' | 'advanced';
/** A program as the shared rules list it, on this page and on a coach's own (coach-model.ts). */
export type HubProgram = {
  coachId: string; id: string; title: string; level: Level; thumb: string | null;
  price: { kind: 'from' | 'one' | 'ask'; amount: number };
};
type HubCoach = { id: string; place: string; prices: { minutes: number; price: number }[]; next: number | null; more: number };
type Hub = { desk: boolean; lessons: HubLesson[]; joined: HubProgram[]; programs: HubProgram[]; coaches: HubCoach[] };

// ---- What the page has read ----

/** The four lists the page starts from. */
export const LISTS = ['coaches', 'lessons', 'programs', 'joined'] as const;
export type List = typeof LISTS[number];

/**
 * What has been read so far, each as the database handed it over. A list
 * that has not answered yet is undefined — one that answered with nothing
 * is null — and of the rest, what has answered is there under its key.
 */
export type Read = {
  coaches?: unknown;
  lessons?: unknown;
  programs?: unknown;
  joined?: unknown;
  /** A coach's times, by the coach. */
  slots: Record<string, unknown>;
  /** A member's public record, by the member: null for one who has none. */
  members: Record<string, PublicMember | null>;
  /** A lesson's request to move it, by the lesson's key. */
  changes: Record<string, unknown>;
  /** A coach's phone number, by the coach, as it is kept: '' for none. */
  phones: Record<string, unknown>;
};
export const NOTHING_READ: Read = { slots: {}, members: {}, changes: {}, phones: {} };

/** What the page still has to read, as far as what it has tells. */
export type Needs = {
  /** Whose member's record: a coach with none is not listed, and a row names its coach. */
  members: string[];
  /** Whose times. */
  slots: string[];
  /** The lessons whose request to move them is asked after. */
  changes: { key: string; coachId: string; slotId: string }[];
  /** The coaches whose phone number a lesson's row shows: those of a lesson that is too late to cancel. */
  phones: string[];
};

const has = (map: object, key: string) => Object.hasOwn(map, key);

// ---- Rows ----

export type LessonRow = {
  key: string;
  /** «Н. Баярсайхан»; «—» for a coach nobody can name. */
  coach: string;
  initials: string;
  /** «60 мин · 80,000₮». */
  facts: string;
  /** «10:00» and «Мя 5/18», on the phone's clock. */
  time: string;
  day: string;
  /** The row as a screen reader says it. */
  said: string;
  gone: boolean;
  /** «Цаг солих хүсэлт илгээсэн: Мя 5/19 · 14:00», where one waits. */
  pending: string | null;
  mayCancel: boolean;
  /** The coach's number, where the member can no longer cancel and the coach has one: as it is shown and dialled. */
  phone: string | null;
  /** The lesson as the shared rule has it: what a change is made with. */
  lesson: HubLesson;
};

export type ProgramRow = {
  key: string;
  coachId: string;
  id: string;
  title: string;
  /** «О. Алтангэрэл · Дунд шат»; '' where neither can be told. */
  sub: string;
  /** «Эхлэх үнэ 480,000₮», «350,000₮», «Үнийг дасгалжуулагчаас асууна». */
  price: string;
  /** The picture, where it is one a phone can draw. */
  thumb: string | null;
  said: string;
};

export type CoachRow = {
  id: string;
  name: string;
  initials: string;
  /** Where they teach; '' where they have not said. */
  place: string;
  /** «30 мин 50,000₮ · 60 мин 80,000₮», or that the price is to be asked. */
  prices: string;
  /** «Ойрын сул цаг: Бя 5/16 · 10:00», or that there is none: the line whole. */
  next: string;
  /**
   * The same line where it names a time, in the two parts a phone too narrow
   * for it draws one under the other — «Ойрын сул цаг:» and «Бя 5/16 · 10:00».
   * Null where the coach has no open time.
   */
  nextParts: [string, string] | null;
  /** «+5»: the open times after the next one; '' for none. */
  more: string;
  said: string;
};

export type Page = {
  /** The member is a coach taking bookings: the way to their own desk is shown. */
  desk: boolean;
  lessons: LessonRow[];
  joined: ProgramRow[];
  programs: ProgramRow[];
  coaches: CoachRow[];
};

// ---- Words ----

const two = (n: number) => String(n).padStart(2, '0');
/** «10:00», on the phone's clock. */
export const clock = (ms: number) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
/** «Мя 5/18 · 10:00». */
const when = (ms: number, now: number, lang: Lang) => `${briefMoment(ms, now, lang)} · ${clock(ms)}`;
/** «60 мин · 80,000₮»: how long a lesson is and what it costs — the length alone where no price is set. */
export const lengthAndPrice = (minutes: number, price: number, t: T) => `${minutes} ${t('coMin')}${price ? ` · ${money(price)}` : ''}`;

const LEVEL_KEY = { beginner: 'cpLevelBeginner', intermediate: 'cpLevelIntermediate', advanced: 'cpLevelAdvanced' } as const;
/** For whom a program is: «Анхан шат», «Дунд шат», «Ахисан шат» — and nothing for one that is for every level. */
export const levelWord = (level: Level, t: T) => (level !== 'all' ? t(LEVEL_KEY[level]) : '');

/**
 * A phone number as it is dialled — figures, with a plus before them where
 * one is written — or null for what is none: a row offers to call nothing
 * else.
 */
export function phoneOf(v: unknown): string | null {
  // Kept as a number, it is one only where it is a whole number above nought.
  const s = typeof v === 'number' ? (Number.isSafeInteger(v) && v > 0 ? String(v) : '') : typeof v === 'string' ? v : '';
  const figures = s.replace(/[\s().-]/g, '');
  return /^\+?\d{6,15}$/.test(figures) ? figures : null;
}

type Ctx = { memberId: string; now: number; lang: Lang; t: T };

function lessonRow(l: HubLesson, read: Read, { now, lang, t }: Ctx): LessonRow {
  const member = l.coachId ? read.members[l.coachId] : null;
  const coach = shortName(member);
  const facts = lengthAndPrice(l.minutes, l.price, t);
  const day = briefMoment(l.start, now, lang);
  const time = clock(l.start);
  const pending = l.want !== null ? t('coMovePending', { w: when(l.want, now, lang) }) : null;
  const late = !l.gone && !l.mayCancel;
  return {
    key: l.key, coach, initials: initials(member), facts, time, day,
    said: [coach, day, time, facts].join(', '),
    gone: l.gone, pending, mayCancel: l.mayCancel,
    phone: late && l.coachId ? phoneOf(read.phones[l.coachId]) : null,
    lesson: l,
  };
}

/**
 * A program's row. `whose` is the coach's name where the row says whose the
 * program is — '' on that coach's own page, which says it once, at its top.
 */
export function programLine(p: HubProgram, whose: string, t: T): ProgramRow {
  const sub = [whose, levelWord(p.level, t)].filter(Boolean).join(' · ');
  const price = p.price.kind === 'from' ? t('cpFrom', { p: money(p.price.amount) }) : p.price.kind === 'one' ? money(p.price.amount) : t('coPriceAsk');
  return {
    key: `${p.coachId}/${p.id}`, coachId: p.coachId, id: p.id, title: p.title, sub, price, thumb: drawable(p.thumb),
    said: [p.title, sub, price].filter(Boolean).join(', '),
  };
}

function programRow(p: HubProgram, read: Read, { t }: Ctx): ProgramRow {
  const member = read.members[p.coachId];
  return programLine(p, member ? shortName(member) : '', t);
}

function coachRow(c: HubCoach, read: Read, { now, lang, t }: Ctx): CoachRow {
  const member = read.members[c.id];
  const name = shortName(member);
  const prices = c.prices.map(p => `${p.minutes} ${t('coMin')} ${money(p.price)}`).join(' · ') || t('coPriceAsk');
  const nextParts: CoachRow['nextParts'] = c.next !== null ? [`${t('coNextFree')}:`, when(c.next, now, lang)] : null;
  const next = nextParts ? nextParts.join(' ') : t('coNoFree');
  return {
    id: c.id, name, initials: initials(member), place: c.place, prices, next, nextParts,
    more: c.more > 0 ? `+${c.more}` : '',
    said: [name, c.place, prices, next, c.more > 0 ? t('coMoreTimes', { n: c.more }) : ''].filter(Boolean).join(', '),
  };
}

// ---- The page ----

/**
 * Where the page stands with what it has read: what it still has to read
 * (`needs`: null until the four lists have answered, and then filled in as
 * far as what is there tells), and the page itself — null until everything
 * it needs is there, so that a row is not drawn one way and a moment later
 * another.
 *
 * A lesson's request, and its coach's number, are asked after once the
 * coach's times have answered and the lesson's own time is seen to stand:
 * until then it reads as one whose time was withdrawn, which has neither.
 */
export function coachingState(read: Read, ctx: Ctx): { needs: Needs | null; page: Page | null } {
  if (!LISTS.every(list => read[list] !== undefined)) return { needs: null, page: null };
  const { memberId, now } = ctx;
  const first = hubNeeds({ coaches: read.coaches, lessons: read.lessons, programs: read.programs, joined: read.joined, now }) as Pick<Needs, 'members' | 'slots'>;

  const hub = coachingHub({
    coaches: read.coaches, slots: read.slots, lessons: read.lessons, changes: read.changes, programs: read.programs, joined: read.joined,
    memberId, now,
    isMember: (id: string) => !!read.members[id],
    // Two coaches with the same next time come in the order of the names their rows show.
    nameOf: (id: string) => shortName(read.members[id]).toLowerCase(),
  }) as Hub;
  const standing = hub.lessons.filter(l => !l.gone && l.coachId && l.slotId);
  const needs: Needs = {
    members: first.members,
    slots: first.slots,
    changes: standing.map(l => ({ key: l.key, coachId: l.coachId as string, slotId: l.slotId as string })),
    phones: [...new Set(standing.filter(l => !l.mayCancel).map(l => l.coachId as string))].sort(),
  };
  const whole = needs.members.every(id => has(read.members, id)) && needs.slots.every(id => has(read.slots, id))
    && needs.changes.every(c => has(read.changes, c.key)) && needs.phones.every(id => has(read.phones, id));
  if (!whole) return { needs, page: null };

  return {
    needs,
    page: {
      desk: hub.desk,
      lessons: hub.lessons.map(l => lessonRow(l, read, ctx)),
      joined: hub.joined.map(p => programRow(p, read, ctx)),
      programs: hub.programs.map(p => programRow(p, read, ctx)),
      coaches: hub.coaches.map(c => coachRow(c, read, ctx)),
    },
  };
}

/**
 * What was read with whatever the page no longer asks for taken out of it,
 * so that a lesson booked again is not shown the request its earlier
 * booking had. The same object when there is nothing to take out.
 */
export function prune(read: Read, needs: Needs): Read {
  const keep = (map: Record<string, unknown>, keys: string[]) => {
    const wanted = new Set(keys);
    const names = Object.keys(map);
    return names.every(k => wanted.has(k)) ? map : Object.fromEntries(names.filter(k => wanted.has(k)).map(k => [k, map[k]]));
  };
  const slots = keep(read.slots, needs.slots);
  const changes = keep(read.changes, needs.changes.map(c => c.key));
  const phones = keep(read.phones, needs.phones);
  return slots === read.slots && changes === read.changes && phones === read.phones ? read : { ...read, slots, changes, phones };
}

// ---- A change, in words ----

/** What stands under «Энэ хичээлийг цуцлах уу?»: which lesson, and what cancelling it does. */
export function cancelAskText(row: LessonRow, t: T): string {
  return t('coCancelAskText', { w: [row.coach, row.day, row.time].join(' · ') });
}

/** The longest a member's name is written into a notice: the day beside it always has its room. */
const MOST_NAME = 80;

/**
 * A member's whole name in V1's order (member-record.js: memberName) — the
 * given name and the family name; else the name the record carries whole;
 * else the nickname — from the words of the record alone: what is no word is
 * passed over, and a member with none is a dash.
 */
export function wholeName(member: PublicMember): string {
  const word = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const name = [word(member.firstName), word(member.lastName)].filter(Boolean).join(' ')
    || word(member.fullName) || word(member.name) || word(member.username);
  return Array.from(name).slice(0, MOST_NAME).join('').trim() || '—';
}

/**
 * The notice a coach is sent when a member cancels: V1's heading, and under
 * it who and which lesson — the member's whole name, and the day said whole,
 * for the coach reads it on whatever day they open it (V1 writes «Маргааш»).
 */
export function cancelNotice(member: PublicMember, lesson: HubLesson, now: number, lang: Lang, t: T): { title: string; body: string } {
  return { title: t('coNtfCancelled'), body: `${wholeName(member)} · ${dayAndHour(lesson.start, new Date(now), lang)}` };
}

export type Act = 'cancel' | 'unask' | 'drop';
/** Why a change was not made: the shared rule's reasons, and this phone's own. */
export type Why = 'not' | 'late' | 'refused' | 'offline' | 'busy';

/** Why a change was not made, as the line beside its button says it. */
export function troubleOf(act: Act, why: Why, t: T): string {
  if (why === 'offline') return t('offlineError');
  if (why === 'busy') return t('changePending');
  if (act === 'cancel') return why === 'late' ? t('coTooLate') : t('coCancelFailed');
  return t(act === 'unask' ? 'coUnaskFailed' : 'coRemoveFailed');
}

// ---- Where the rows lead ----

/**
 * The app's own screens of coaching, each by its address: under the Club
 * tab, a coach's page (16b), a program's (16c), and a coach's own desk with
 * the form for their own words (16d); and, over the tabs, the step that
 * books one of a coach's times, the step that moves a lesson (16b), the
 * step that asks to join a program (16c) and the step a coach opens times
 * with (16d).
 */
export const COACHING_ROUTES = {
  coach: (id: string) => ({ pathname: '/club/coaching/c/[id]', params: { id } }) as const,
  book: (coachId: string, slotId: string) => ({ pathname: '/book-lesson/[coach]/[slot]', params: { coach: coachId, slot: slotId } }) as const,
  move: (coachId: string, slotId: string) => ({ pathname: '/move-lesson/[coach]/[slot]', params: { coach: coachId, slot: slotId } }) as const,
  program: (coachId: string, id: string) => ({ pathname: '/club/coaching/p/[coach]/[id]', params: { coach: coachId, id } }) as const,
  join: (coachId: string, id: string) => ({ pathname: '/join-program/[coach]/[id]', params: { coach: coachId, id } }) as const,
  desk: '/club/coaching/desk',
  words: '/club/coaching/words',
  openTimes: '/open-times',
} as const;

/**
 * V1's page for each part of coaching the app has not rebuilt: the form a
 * coach adds a program with, and changes one of their own.
 */
export const COACHING_PAGES = {
  add: '/coaching/new',
  edit: (id: string) => `/coaching/edit/${encodeURIComponent(id)}`,
} as const;
