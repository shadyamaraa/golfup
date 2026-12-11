// What the step that asks to join a program (16c · Сургалтад бүртгүүлэх)
// shows and says, worked out from the data alone so that it can be tested
// without a phone. The rules — whether there is such a program, whether
// the member can ask to join it, its prices each by the place it is kept
// at — are the shared ones (@ubgolf/core/program-joining, over V1's own
// coaching-programs.js); here they are turned into the step's rows and its
// words: the price chosen, why nothing was asked, and what was asked read
// back.
import { isAddress } from '@ubgolf/core/member-coaching';
import { programPage } from '@ubgolf/core/program-joining';
import type { PublicMember } from '../data/members.ts';
import type { T } from '../play/list-model.ts';
import { initials, shortName } from '../play/names.ts';
import { askedWords, peopleLine, priceRows, type PriceRow, type RulePage, type Shown } from './program-model.ts';

// ---- What the step has read ----

/**
 * What has been read so far, each as the database handed it over. What has
 * not answered yet is undefined; what answered with nothing is null.
 */
export type JoinRead = {
  /** The coach's own record among the coaches. */
  coach?: unknown;
  /** Their member's record: null for one who has none. */
  member?: PublicMember | null;
  /** The program. */
  program?: unknown;
  /** The member's own request to join it. */
  request?: unknown;
};

// ---- Rows ----

export type JoinView = {
  title: string;
  /** «Н. Баярсайхан»; «—» for a coach nobody can name. */
  coach: string;
  initials: string;
  /** Which program and whose, as a screen reader says it. */
  said: string;
  /** The prices, the chosen one marked. */
  prices: (PriceRow & { on: boolean })[];
  /** The price a press asks for: the one chosen, while it is listed as it was when it was chosen; null for none. */
  chosen: Shown | null;
  /** The first price there is to ask for: what the step begins with. Null where there is none. */
  first: Shown | null;
  /** The price that was chosen is no longer listed as it was: the member chooses again. */
  lost: boolean;
  /** «Нэг төлбөрөөр 2 хүртэл хүн хамт суралцана.»; '' for one. */
  people: string;
};

export type JoinState =
  /** Not everything the step is drawn from has answered yet. */
  | { state: 'reading' }
  /** No such program to ask about: the address names none, or one that is not on offer. */
  | { state: 'none' }
  /** The program is the member's own: nobody asks to join their own. */
  | { state: 'own' }
  /** A request of the member's already stands: «Та бүртгүүлсэн: 4 хичээл · 480,000₮». */
  | { state: 'asked'; line: string }
  | { state: 'step'; view: JoinView };

const same = (a: Shown, b: Shown) => a.key === b.key && a.label === b.label && a.price === b.price;

/**
 * Where the step stands with what it has read. `choice` is the price the
 * member chose, as it was listed then — or the one the step began with;
 * null before there is one.
 */
export function joinState(read: JoinRead, asked: { coachId: string; programId: string; choice: Shown | null }, ctx: { memberId: string; t: T }): JoinState {
  const { coachId, programId, choice } = asked;
  if (!isAddress(coachId) || !isAddress(programId)) return { state: 'none' };
  if (read.coach === undefined || read.member === undefined || read.program === undefined || read.request === undefined) return { state: 'reading' };
  const { memberId, t } = ctx;
  // Nobody asks as an admin: the page an admin alone is shown — of a program that is hidden, or whose coach is
  // switched off — is of one that is not on offer. So a program has a page here where it is on offer, the member's
  // own, or asked for by them already.
  const page = programPage({
    coach: read.coach, hasMember: !!read.member, program: read.program, request: read.request, coachId, programId, memberId, admin: false,
  }) as RulePage | null;
  if (!page) return { state: 'none' };
  if (page.own) return { state: 'own' };
  if (page.asked) return { state: 'asked', line: t('cpYouJoined', { o: askedWords(page.asked.label, page.asked.price) }) };

  const rows = priceRows(page.options, t);
  const chosen = choice ? rows.find(row => row.askable && same(row.shown, choice))?.shown ?? null : null;
  const coach = shortName(read.member);
  return {
    state: 'step',
    view: {
      title: page.title,
      coach,
      initials: initials(read.member),
      said: [page.title, coach].join(', '),
      prices: rows.map(row => ({ ...row, on: !!chosen && same(row.shown, chosen) })),
      chosen,
      first: rows.find(row => row.askable)?.shown ?? null,
      lost: !!choice && !chosen,
      people: peopleLine(page.people, t),
    },
  };
}

// ---- The press, in words ----

/** How the request is answered and how the coach is paid: the line under the form, and under what was asked. */
export const joinNote = (t: T) => `${t('cpJoinHint')} ${t('coPayNote')}`;

/** Why nothing was asked: the shared rule's reasons, and this phone's own. */
export type JoinWhy = 'not' | 'asked' | 'closed' | 'changed' | 'refused' | 'offline' | 'busy';

/** Why nothing was asked, as the line over the button says it. */
export function joinTrouble(why: JoinWhy, t: T): string {
  if (why === 'offline') return t('offlineError');
  if (why === 'busy') return t('changePending');
  if (why === 'changed') return t('cpChanged');
  if (why === 'asked') return t('cpAlready');
  if (why === 'closed' || why === 'not') return t('cpClosed');
  return t('cpJoinFailed');
}

// ---- What was asked, read back ----

export type JoinedView = {
  title: string;
  coach: string;
  initials: string;
  /** «4 хичээл · 480,000₮»: the price the request names. */
  what: string;
  said: string;
};

/** What a request came to, as the step reads it back: the program, its coach, and the price asked for. */
export function joinedView(view: JoinView, out: { label: string; price: number }): JoinedView {
  const what = askedWords(out.label, out.price);
  return { title: view.title, coach: view.coach, initials: view.initials, what, said: [view.title, view.coach, what].join(', ') };
}
