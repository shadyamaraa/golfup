// What a coach's own desk (16d · Миний хуваарь) shows, worked out from the
// data alone so that it can be tested without a phone. The rules — whether
// the member is a coach taking bookings, their times still to come day by
// day with who booked which and what request waits on it, their programs
// with who asked to join each, and what they say of themselves — are the
// shared ones (@ubgolf/core/coach-desk, over V1's own coaching.js and
// coaching-programs.js); here they are turned into what the page still has
// to read, its rows and its words: the question it asks before a change
// that cannot be taken back, what it says when a change was made or was
// not, and the notice a member is sent.
import { coachDesk } from '@ubgolf/core/coach-desk';
import type { PublicMember } from '../data/members.ts';
import { plainDay, type Lang } from '../i18n/dates.ts';
import { money } from '../i18n/money.ts';
import type { T } from '../play/list-model.ts';
import { drawable } from '../play/tournament-model.ts';
import { bioLines, dayTitle, pricesLine, wholeMoment, type Ctx } from './coach-model.ts';
import { clock, lengthAndPrice, phoneOf, wholeName, type HubProgram } from './coaching-model.ts';

// ---- What the shared rule answers with ----

type RuleTime = {
  id: string; start: number; minutes: number; price: number; status: 'open' | 'booked' | null;
  /** Of a booked one: whether its booking is there, who booked (null where that cannot be told) and what they wrote. */
  found: boolean; playerId: string | null; note: string;
  /** The request to move it that waits, or null. */
  want: { start: number; note: string } | null;
};
type RuleAsked = { playerId: string; label: string; price: number; note: string; at: number };
type RuleProgram = HubProgram & { active: boolean; asked: RuleAsked[] };
type RuleDesk = {
  profile: { bio: string; place: string; price30: number; price60: number };
  booked: number; waiting: number;
  days: { day: string; times: RuleTime[] }[];
  programs: RuleProgram[];
  people: string[];
};

// ---- What the page has read ----

/** The six places the desk is drawn from. */
export const LISTS = ['coach', 'slots', 'bookings', 'changes', 'programs', 'enrollments'] as const;
export type List = typeof LISTS[number];

/**
 * What has been read so far, each as the database handed it over. What has
 * not answered yet is undefined; what answered with nothing is null.
 */
export type DeskRead = {
  /** The member's own record among the coaches. */
  coach?: unknown;
  /** Their times, the bookings of those times and the requests to move a lesson, each from an hour back on. */
  slots?: unknown;
  bookings?: unknown;
  changes?: unknown;
  /** Their programs, and who asked to join each. */
  programs?: unknown;
  enrollments?: unknown;
  /** A member's public record, by the member: null for one who has none. */
  members: Record<string, PublicMember | null>;
  /** A member's phone number, by the member, as it is kept: '' for none. */
  phones: Record<string, unknown>;
};
export const NOTHING_READ: DeskRead = { members: {}, phones: {} };

const has = (map: object, key: string) => Object.hasOwn(map, key);
/** What wholeName says of a member with no name. */
const NOBODY = '—';

// ---- Rows ----

/** A time nobody has booked. */
export type OpenRow = {
  kind: 'open';
  id: string;
  /** «10:00», on the phone's clock. */
  time: string;
  /** «60 мин · 80,000₮ · сул» — without the last word for a time that says neither that it is open nor that it is booked. */
  facts: string;
  /** The row as a screen reader says it, its day with it. */
  said: string;
  /** What the button that takes the time back is called: «Цагийг хаах: Маргааш · Бямба, 10:00». */
  removeLabel: string;
};

/** A request to move a lesson, waiting on the coach. */
export type AskRow = {
  /** The moment asked for, said whole: «5-р сарын 19 · Мягмар 14:00». */
  when: string;
  /** What the member wrote with it; '' for nothing. */
  note: string;
  said: string;
  /** The request as this row says it — who asks, and the moment asked for: what an answer is checked against. */
  shown: { playerId: string; want: number };
};

/** A lesson: a time somebody has booked. */
export type LessonRow = {
  kind: 'lesson';
  id: string;
  start: number;
  time: string;
  /** Who booked, by their whole name; «Захиалагдсан» where nobody can be named. */
  name: string;
  /** «60 мин · 80,000₮». */
  facts: string;
  /** Their number as it is shown and dialled, where they have one. */
  phone: string | null;
  /** What they wrote for the coach; '' for nothing. */
  note: string;
  said: string;
  /** The lesson said whole, as the question before a cancel names it: «Баярсайхан Нямдорж · 5-р сарын 16 · Бямба 10:00». */
  whole: string;
  /** It can be cancelled from here: every lesson but one whose booking names nobody that can be reached. */
  mayCancel: boolean;
  /** Cancelling it tells a member: its booking is there, and it is somebody else's than the coach's own. */
  tells: boolean;
  /** Who booked as this row says it — null where it names nobody: what a cancel is checked against. */
  shown: { playerId: string | null };
  ask: AskRow | null;
};

export type TimeRow = OpenRow | LessonRow;
export type DayRow = { day: string; title: string; times: TimeRow[] };

/** A member who asked to join a program. */
export type AskedRow = {
  playerId: string;
  /** Their whole name; «—» for a member nobody can name. */
  name: string;
  phone: string | null;
  /** «10 хичээл · 1,200,000₮ · 5-р сарын 14»: the price they asked for by its name, what it costs, and the day they asked. */
  facts: string;
  note: string;
  said: string;
  /** What the button that takes the request off is called: «Бүртгэлээс хасах: Баярсайхан Нямдорж». */
  dropLabel: string;
};

export type ProgramBlock = {
  id: string;
  title: string;
  /** The small picture, where it is one a phone can draw. */
  thumb: string | null;
  /** Members see it. */
  active: boolean;
  /** «Нийтлэгдсэн» or «Нуусан». */
  tag: string;
  /** «3 хүн бүртгүүлсэн». */
  count: string;
  said: string;
  asked: AskedRow[];
};

/** What the coach says of themselves, as the members read it on the coach's page. */
export type ProfileBlock = {
  /** Their own words, line by line as they wrote them; '' for nothing. */
  bio: string;
  /** Where they teach; '' where they have not said. */
  place: string;
  /** «30 мин 50,000₮ · 60 мин 80,000₮»; '' where no price is set. */
  prices: string;
};

export type DeskPage = {
  /** «Ирэх хичээл: 3», and « · Цаг солих хүсэлт: 1» where one waits. */
  summary: string;
  /** The coach's times still to come, day by day. */
  days: DayRow[];
  /** Their programs, hidden ones too: those the members see first, and of those the newest. */
  programs: ProgramBlock[];
  profile: ProfileBlock;
};

export type DeskState =
  /**
   * Not everything the desk is drawn from has answered yet. `people`: whose
   * record and number it says, as soon as the six places tell — null until
   * then.
   */
  | { state: 'reading'; people: string[] | null }
  /** The member is not a coach taking bookings. */
  | { state: 'none' }
  | { state: 'page'; people: string[]; page: DeskPage };

function timeRow(s: RuleTime, title: string, read: DeskRead, { memberId, now, lang, t }: Ctx): TimeRow {
  const time = clock(s.start);
  const length = lengthAndPrice(s.minutes, s.price, t);
  if (s.status !== 'booked') {
    const facts = s.status === 'open' ? `${length} · ${t('coOpen')}` : length;
    return { kind: 'open', id: s.id, time, facts, said: [title, time, facts].join(', '), removeLabel: `${t('coRemoveSlot')}: ${title}, ${time}` };
  }
  const member = s.playerId ? read.members[s.playerId] ?? null : null;
  // A lesson says that it is one, where it cannot say whose: a dash would say nothing.
  const named = member ? wholeName(member) : NOBODY;
  const name = named === NOBODY ? t('coBusy') : named;
  const note = s.note;
  const want = s.want;
  const when = want ? wholeMoment(want.start, now, lang) : '';
  const ask: AskRow | null = want && s.playerId ? {
    when, note: want.note,
    said: [`${t('coChAsk')}: ${when}`, want.note ? `«${want.note}»` : ''].filter(Boolean).join(', '),
    shown: { playerId: s.playerId, want: want.start },
  } : null;
  return {
    kind: 'lesson', id: s.id, start: s.start, time, name, facts: length,
    phone: s.playerId ? phoneOf(read.phones[s.playerId]) : null,
    note,
    said: [title, time, name, length, note ? `«${note}»` : ''].filter(Boolean).join(', '),
    whole: `${name} · ${wholeMoment(s.start, now, lang)}`,
    mayCancel: !(s.found && !s.playerId),
    tells: s.found && !!s.playerId && s.playerId !== memberId,
    shown: { playerId: s.playerId },
    ask,
  };
}

function askedRow(e: RuleAsked, read: DeskRead, { now, lang, t }: Ctx): AskedRow {
  const member = read.members[e.playerId] ?? null;
  const name = member ? wholeName(member) : NOBODY;
  const facts = [e.label, e.price ? money(e.price) : '', e.at ? plainDay(e.at, new Date(now), lang) : ''].filter(Boolean).join(' · ');
  return {
    playerId: e.playerId, name, phone: phoneOf(read.phones[e.playerId]), facts, note: e.note,
    said: [name, facts, e.note ? `«${e.note}»` : ''].filter(Boolean).join(', '),
    dropLabel: `${t('cpDropTitle')}: ${name}`,
  };
}

function programBlock(p: RuleProgram, read: DeskRead, ctx: Ctx): ProgramBlock {
  const { t } = ctx;
  const tag = t(p.active ? 'cpShown' : 'cpHidden');
  const count = t('cpAsked', { n: p.asked.length });
  return {
    id: p.id, title: p.title, thumb: drawable(p.thumb), active: p.active, tag, count,
    said: [p.title, tag, count].join(', '),
    asked: p.asked.map(e => askedRow(e, read, ctx)),
  };
}

// ---- The page ----

/**
 * Where the desk stands with what it has read. There is no desk as soon as
 * the member's own record among the coaches says so; the page itself waits
 * for the six places it is drawn from, and then for the record and the
 * number of every member it names, so that a row is not drawn one way and a
 * moment later another.
 */
export function deskState(read: DeskRead, ctx: Ctx): DeskState {
  if (read.coach === undefined) return { state: 'reading', people: null };
  const { memberId, now, lang, t } = ctx;
  const own = { coach: read.coach, coachId: memberId, now };
  if (!coachDesk({ ...own, slots: null, bookings: null, changes: null, programs: null, enrollments: null })) return { state: 'none' };
  if (!LISTS.every(list => read[list] !== undefined)) return { state: 'reading', people: null };
  const desk = coachDesk({
    ...own, slots: read.slots, bookings: read.bookings, changes: read.changes, programs: read.programs, enrollments: read.enrollments,
  }) as RuleDesk | null;
  if (!desk) return { state: 'none' };
  const people = desk.people;
  if (!people.every(id => has(read.members, id) && has(read.phones, id))) return { state: 'reading', people };

  const { profile } = desk;
  const prices = [{ minutes: 30, price: profile.price30 }, { minutes: 60, price: profile.price60 }].filter(p => p.price > 0);
  return {
    state: 'page',
    people,
    page: {
      summary: [t('coDeskSub', { n: desk.booked }), desk.waiting ? t('coChN', { n: desk.waiting }) : ''].filter(Boolean).join(' · '),
      days: desk.days.map((d) => {
        const title = dayTitle(d.day, d.times[0].start, now, lang, t);
        return { day: d.day, title, times: d.times.map(s => timeRow(s, title, read, ctx)) };
      }),
      programs: desk.programs.map(p => programBlock(p, read, ctx)),
      profile: { bio: bioLines(profile.bio), place: profile.place, prices: prices.length ? pricesLine(prices, t) : '' },
    },
  };
}

/** One of the page's lessons by its time's key, or null. */
export function lessonOn(page: DeskPage, slotId: string): LessonRow | null {
  for (const d of page.days) {
    for (const row of d.times) if (row.id === slotId) return row.kind === 'lesson' ? row : null;
  }
  return null;
}

/** One of the page's programs by its key, or null. */
export const programOn = (page: DeskPage, programId: string): ProgramBlock | null => page.programs.find(p => p.id === programId) ?? null;

// ---- A row, as a change and its trouble name it ----

/** A time's row, a program's and a request's to join one, each by a name of its own. */
export const DESK_KEYS = {
  time: (slotId: string) => `t/${slotId}`,
  program: (programId: string) => `p/${programId}`,
  asked: (programId: string, playerId: string) => `a/${programId}/${playerId}`,
} as const;

/** Whether the page still has the row a key names. */
export function standsOn(page: DeskPage, key: string): boolean {
  if (page.days.some(d => d.times.some(row => DESK_KEYS.time(row.id) === key))) return true;
  return page.programs.some(p => DESK_KEYS.program(p.id) === key || p.asked.some(e => DESK_KEYS.asked(p.id, e.playerId) === key));
}

// ---- A question before a change that cannot be taken back ----

/** What is being asked about: a lesson's cancel — with who booked it as the row said — a program's removal, or a request taken off one. */
export type Asking =
  | { kind: 'cancel'; slotId: string; playerId: string | null }
  | { kind: 'remove'; programId: string }
  | { kind: 'drop'; programId: string; playerId: string };

export type Question = { title: string; text: string; yes: string };

/**
 * The question as the page stands now, or null where there is no longer
 * anything to ask about: the lesson is gone, has become another member's or
 * cannot be cancelled from here; the program is gone; the request is gone.
 */
export function questionOf(page: DeskPage, asking: Asking, t: T): Question | null {
  if (asking.kind === 'cancel') {
    const row = lessonOn(page, asking.slotId);
    if (!row || !row.mayCancel || row.shown.playerId !== asking.playerId) return null;
    return { title: t('coDeskCancelAsk'), text: `${row.whole}. ${t(row.tells ? 'coDeskCancelTold' : 'coDeskCancelOpen')}`, yes: t('coDeskCancelYes') };
  }
  const program = programOn(page, asking.programId);
  if (!program) return null;
  if (asking.kind === 'remove') {
    const n = program.asked.length;
    return { title: t('cpDeleteAsk', { t: program.title }), text: n > 0 ? t('cpDeleteWith', { n }) : '', yes: t('cpDelete') };
  }
  const row = program.asked.find(e => e.playerId === asking.playerId);
  if (!row) return null;
  // A member nobody can name is not asked about by a dash.
  return { title: row.name === NOBODY ? t('cpDropAskUnnamed') : t('cpDropConfirm', { n: row.name }), text: `${program.title}. ${t('cpDropText')}`, yes: t('cpDropTitle') };
}

// ---- A change, in words ----

export type DeskAct = 'withdraw' | 'cancel' | 'grant' | 'decline' | 'show' | 'hide' | 'remove' | 'drop';
/** Why a change was not made: the shared rule's reasons, and this phone's own. */
export type DeskWhy = 'not' | 'gone' | 'taken' | 'changed' | 'past' | 'same' | 'clash' | 'refused' | 'offline' | 'busy';

const GONE = {
  withdraw: 'coDeskTimeGone', cancel: 'coDeskLessonGone', grant: 'coDeskAskGone', decline: 'coDeskAskGone',
  show: 'cpDeskGone', hide: 'cpDeskGone', remove: 'cpDeskGone', drop: 'cpDeskAskGone',
} as const;

/** Why a change was not made, as the line beside its row says it. */
export function deskTrouble(act: DeskAct, why: DeskWhy, t: T): string {
  if (why === 'offline') return t('offlineError');
  if (why === 'busy') return t('changePending');
  if (why === 'taken') return t('coJustTaken');
  if (why === 'past') return t('coChPast');
  if (why === 'same') return t('coChSame');
  if (why === 'clash') return t('coChBusy');
  if (why === 'changed') return t('coDeskChanged');
  if (why === 'gone') return t(GONE[act]);
  return t('coSaveFailed');
}

const DONE = { cancel: 'coCancelled', grant: 'coChDone', decline: 'coChDeclined', remove: 'cpDeleted', drop: 'cpDropped' } as const;

/**
 * What the desk says at its top once a change is made (V1's own lines); null
 * for a change the desk shows by itself — a time taken back is gone from its
 * day, and a program shown or hidden says so on its own row.
 */
export function doneLine(act: DeskAct, t: T): string | null {
  return act === 'cancel' || act === 'grant' || act === 'decline' || act === 'remove' || act === 'drop' ? t(DONE[act]) : null;
}

// ---- The notices ----

type Notice = { title: string; body: string };

/**
 * The notice a member is sent when their coach cancels their lesson: V1's
 * heading, and under it who and which lesson — the coach's whole name, and
 * the day said whole, for the member reads it on whatever day they open it.
 */
export function cancelledNotice(coach: PublicMember, row: LessonRow, now: number, lang: Lang, t: T): Notice {
  return { title: t('coNtfCancelled'), body: `${wholeName(coach)} · ${wholeMoment(row.start, now, lang)}` };
}

/**
 * The notice a member is sent when their coach answers their request to
 * move a lesson — granted, or turned down: V1's heading, and under it who,
 * and from when to when. Null for a lesson no request waits on.
 */
export function answerNotice(coach: PublicMember, row: LessonRow, granted: boolean, now: number, lang: Lang, t: T): Notice | null {
  if (!row.ask) return null;
  return {
    title: t(granted ? 'coNtfMoved' : 'coNtfDeclined'),
    body: `${wholeName(coach)} · ${wholeMoment(row.start, now, lang)} → ${wholeMoment(row.ask.shown.want, now, lang)}`,
  };
}

/**
 * The notice a member is sent when a program they asked to join is removed,
 * or their request is taken off it: V1's heading, and under it the
 * program's title.
 */
export function programNotice(did: 'removed' | 'dropped', title: string, t: T): Notice {
  return { title: t(did === 'removed' ? 'cpNtfRemoved' : 'cpNtfDropped'), body: title };
}
