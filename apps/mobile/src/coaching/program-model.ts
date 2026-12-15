// What a program's own page (16c · Сургалт) shows, worked out from the data
// alone so that it can be tested without a phone. The rules — whether there
// is such a program to show this member, its prices each by the place it is
// kept at, where the member stands with it — are the shared ones
// (@ubgolf/core/program-joining, over V1's own coaching-programs.js); here
// they are turned into the page's rows and its words: what is asked for,
// what the coach is told, and why a change was not made. The step that asks
// to join (join-program-model.ts) says a price and a request in the same
// words.
import { MOST_LABEL, MOST_NOTICE, MOST_TITLE, isAddress } from '@ubgolf/core/member-coaching';
import { programPage, soundPoster } from '@ubgolf/core/program-joining';
import type { PublicMember } from '../data/members.ts';
import { money } from '../i18n/money.ts';
import type { T } from '../play/list-model.ts';
import { initials, shortName } from '../play/names.ts';
import { drawable } from '../play/tournament-model.ts';
import { bioLines } from './coach-model.ts';
import { levelWord, phoneOf, wholeName, type Level } from './coaching-model.ts';

// ---- What the shared rule answers with ----

/** A price as the shared rule lists it: `key` the place it is kept at. */
export type RulePrice = { key: string; label: string; price: number; askable: boolean };
export type RulePage = {
  own: boolean; open: boolean; listed: boolean; title: string; level: Level; summary: string; people: number; poster: boolean;
  thumb: string | null; options: RulePrice[]; asked: { label: string; price: number } | null; mayAsk: boolean;
};

// ---- What the page has read ----

/**
 * What has been read so far, each as the database handed it over. What has
 * not answered yet — or is not asked for — is undefined; what answered with
 * nothing is null.
 */
export type ProgramRead = {
  /** The coach's own record among the coaches. */
  coach?: unknown;
  /** Their member's record: null for one who has none. */
  member?: PublicMember | null;
  /** The program. */
  program?: unknown;
  /** The member's own request to join it. */
  request?: unknown;
  /** The program on the member's own list. */
  entry?: unknown;
  /** The poster: null for none, and for one that could not be read. */
  poster?: unknown;
  /** The coach's phone number as it is kept: '' for none. */
  phone?: unknown;
};

// ---- Words the page and the step share ----

export type Ctx = { memberId: string; admin: boolean; t: T };

/** A price as the member is shown it, and as a request for it names it: the place it is kept at, its name and its amount. */
export type Shown = { key: string; label: string; price: number };

export type PriceRow = {
  key: string;
  label: string;
  /** «480,000₮»; «Тохирно» where no price is set. */
  price: string;
  /** A request for it can be kept. */
  askable: boolean;
  /** The row as a screen reader says it. */
  said: string;
  /** What a request for it names. */
  shown: Shown;
};

/** A program's prices as rows. */
export function priceRows(options: RulePrice[], t: T): PriceRow[] {
  return options.map((o) => {
    const price = o.price ? money(o.price) : t('cpAsk');
    return { key: o.key, label: o.label, price, askable: o.askable, said: `${o.label}, ${price}`, shown: { key: o.key, label: o.label, price: o.price } };
  });
}

/**
 * What was asked for, as one line: «4 хичээл · 480,000₮» — the name alone
 * where no price is set (V1), and a dash for a request that names nothing.
 */
export const askedWords = (label: string, price: number) => [label || '—', price ? money(price) : ''].filter(Boolean).join(' · ');

/** «Нэг төлбөрөөр 2 хүртэл хүн хамт суралцана.»; nothing for a program one learns alone. */
export const peopleLine = (people: number, t: T) => (people > 1 ? t('cpPeople', { n: people }) : '');

// ---- The page ----

export type ProgramView = {
  /** The member looking is its coach: the ways to change it are shown, and nothing is asked. */
  own: boolean;
  /** It is not on offer — hidden, or its coach switched off: said on the page («Нуусан»). */
  hidden: boolean;
  title: string;
  /** «Н. Баярсайхан»; «—» for a coach nobody can name. */
  coach: string;
  initials: string;
  /** Whether the coach's own page is there to open: one who is taking bookings. */
  coachPage: boolean;
  /** «Дунд шат»; '' for a program for every level. */
  level: string;
  /** What it says of itself, line by line as it was written; '' for nothing. */
  summary: string;
  prices: PriceRow[];
  /**
   * No price of it is there to ask for here — none is listed, or none in a
   * way a request can name: the member is told to ask the coach («Үнийг
   * дасгалжуулагчаас асууна»).
   */
  askCoach: boolean;
  /** «Нэг төлбөрөөр 2 хүртэл хүн хамт суралцана.»; '' for one. */
  people: string;
  /**
   * The picture the page opens with, for a program that has a poster: the
   * poster itself once it has been read (`whole`), and the small picture a
   * program's row has (`small`), which stands in its place until then —
   * `coming` while the poster is still on its way. Null where there is
   * nothing to draw and nothing on its way.
   */
  picture: { whole: string | null; small: string | null; coming: boolean } | null;
  /**
   * Where the member asked to join: «Та бүртгүүлсэн: 4 хичээл · 480,000₮»,
   * what the question about taking it back names, and the coach's number
   * as it is shown and dialled — null where they have none, undefined
   * until it has been read.
   */
  asked: { line: string; what: string; phone: string | null | undefined } | null;
  /** The member can ask to join now. */
  mayAsk: boolean;
  /** The page's head as a screen reader says it: the title, for whom it is, and that it is hidden. */
  said: string;
};

export type ProgramState =
  /** Not everything the page is drawn from has answered yet. */
  | { state: 'reading' }
  /** No such program to show this member: the address names none, or one hidden from them. */
  | { state: 'none' }
  | { state: 'page'; page: ProgramView };

/**
 * Where the page stands with what it has read. It waits for the program,
 * its coach and where the member stands with it — their request, and the
 * program on their own list, which taking the request back is made from —
 * so that it is not drawn one way and a moment later another. The poster
 * and the coach's number are not waited for.
 */
export function programState(read: ProgramRead, asked: { coachId: string; programId: string }, ctx: Ctx): ProgramState {
  const { coachId, programId } = asked;
  if (!isAddress(coachId) || !isAddress(programId)) return { state: 'none' };
  if (read.coach === undefined || read.member === undefined || read.program === undefined || read.request === undefined || read.entry === undefined) {
    return { state: 'reading' };
  }
  const { memberId, admin, t } = ctx;
  const page = programPage({
    coach: read.coach, hasMember: !!read.member, program: read.program, request: read.request, coachId, programId, memberId, admin,
  }) as RulePage | null;
  if (!page) return { state: 'none' };

  const coach = shortName(read.member);
  const level = levelWord(page.level, t);
  const hidden = !page.open;
  const whole = page.poster ? drawable(soundPoster(read.poster)) : null;
  const small = page.poster ? drawable(page.thumb) : null;
  const coming = page.poster && !whole && read.poster === undefined;
  const what = page.asked ? askedWords(page.asked.label, page.asked.price) : '';
  return {
    state: 'page',
    page: {
      own: page.own,
      hidden,
      title: page.title,
      coach,
      initials: initials(read.member),
      coachPage: page.listed,
      level,
      summary: bioLines(page.summary),
      prices: priceRows(page.options, t),
      askCoach: page.options.length === 0 || (page.open && !page.own && !page.asked && !page.mayAsk),
      people: peopleLine(page.people, t),
      picture: whole || small || coming ? { whole, small, coming } : null,
      asked: page.asked ? {
        line: t('cpYouJoined', { o: what }),
        what: `${page.title} · ${what}`,
        phone: read.phone === undefined ? undefined : phoneOf(read.phone),
      } : null,
      mayAsk: page.mayAsk,
      said: [page.title, level, hidden ? t('cpHidden') : ''].filter(Boolean).join(', '),
    },
  };
}

// ---- The poster's box ----

/** The lowest the poster's box stands: what it has until a picture's shape is known (V1's box has the same). */
export const POSTER_LOWEST = 120;
/** The tallest the poster's box stands, in widths of its own: a tall poster is drawn whole inside it, and the page under it stays near. */
export const POSTER_TALLEST = 1.25;
/** The widest the poster's box is drawn (V1). */
export const POSTER_WIDEST = 420;

/**
 * How tall the poster's box is at a width, for a picture of a shape: the
 * picture's own shape, from POSTER_LOWEST to POSTER_TALLEST widths, in
 * whole pixels — and the lowest for a shape that is not known, or is none.
 */
export function posterHeight(width: number, shape: { width: number; height: number } | null): number {
  const sound = (n: unknown) => Number.isFinite(n) && (n as number) > 0;
  if (!shape || !sound(shape.width) || !sound(shape.height) || !sound(width)) return POSTER_LOWEST;
  const own = Math.round(width * shape.height / shape.width);
  return Math.max(POSTER_LOWEST, Math.min(Math.round(width * POSTER_TALLEST), own));
}

// ---- A change, in words ----

/** What stands under «Энэ сургалтын бүртгэлээ цуцлах уу?»: which request, and what taking it back does. */
export const leaveAskText = (what: string, t: T) => t('cpLeaveAskText', { w: what });

/**
 * The longest a member's name is written into a notice about a program:
 * the program's name and the price beside it always have their room.
 */
const MOST_NAME = MOST_NOTICE - MOST_TITLE - MOST_LABEL - 2 * ' · '.length;

const nameFor = (member: PublicMember) => Array.from(wholeName(member)).slice(0, MOST_NAME).join('').trim();

/**
 * The notice a coach is sent when a member asks to join (V1: joinDialog):
 * V1's heading, and under it who, which program and at which price — the
 * member's whole name.
 */
export function joinNotice(member: PublicMember, title: string, label: string, t: T): { title: string; body: string } {
  return { title: t('cpNtfJoined'), body: `${nameFor(member)} · ${title} · ${label}` };
}

/** The notice a coach is sent when a member takes a request back (V1): who, and which program. */
export function leaveNotice(member: PublicMember, title: string, t: T): { title: string; body: string } {
  return { title: t('cpNtfLeft'), body: `${nameFor(member)} · ${title}` };
}

/** Why a request was not taken back: the shared rule's reasons, and this phone's own. */
export type LeaveWhy = 'not' | 'refused' | 'offline' | 'busy';

/** Why a request was not taken back, as the line under its button says it. */
export function leaveTrouble(why: LeaveWhy, t: T): string {
  if (why === 'offline') return t('offlineError');
  if (why === 'busy') return t('changePending');
  return t('cpLeaveFailed');
}
