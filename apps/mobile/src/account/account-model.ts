// What the Account screen (22) shows, worked out from the data alone so it
// can be tested without a phone: who the member is, since when, their
// Handicap Index® when GHIN® gives one, and how many notices stand.
//
// The parts the screen leads to — the notices, the profile, the settings —
// are still V1's pages (ACCOUNT_PAGES); each becomes a screen of the app
// when it is rebuilt.
import { activeNoticeCount } from '@ubgolf/core/notices';
import { handicapBlock, seesHandicapIndex } from '../home/home-model.ts';
import { initials, shortName } from '../play/names.ts';

/** V1's page for each part of the screen, until the app has its own. */
export const ACCOUNT_PAGES = {
  // V1 has no page for the notices: they are a list on its home, under the bell.
  notices: '/',
  profile: '/profile',
  settings: '/profile/edit',
  admin: '/admin',
} as const;

type AnyMember = {
  id?: string; role?: string; createdAt?: unknown; ghinNumber?: unknown;
  firstName?: string; lastName?: string; username?: string; name?: string;
} | null | undefined;

// The first members were entered long after this day; a date before it is no date.
const NO_MEMBER_BEFORE = new Date(2020, 0, 1).getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The year the member was entered in the club's list: from the record, and
 * for a record that carries no date, from the member's id, which was made
 * of the moment ('u_<ms>_…'). null when neither says.
 */
export function memberSinceYear(member: AnyMember, now = Date.now()): number | null {
  if (!member) return null;
  const fromId = /^u_(\d{13})_/.exec(String(member.id ?? ''))?.[1];
  for (const v of [member.createdAt, fromId]) {
    const ms = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN;
    if (Number.isFinite(ms) && ms >= NO_MEMBER_BEFORE && ms <= now + DAY_MS) return new Date(ms).getFullYear();
  }
  return null;
}

export type AccountCard = {
  /** «БТ»: the square beside the name. */
  initials: string;
  /** «Б. Тэмүүлэн». */
  name: string;
  since: number | null;
};

export function accountCard(member: AnyMember, now = Date.now()): AccountCard {
  return { initials: initials(member), name: shortName(member), since: memberSinceYear(member, now) };
}

/**
 * The member's Handicap Index® as GHIN® gives it, for a member who is shown
 * it (the trial switch, a GHIN® number of their own). null for everyone
 * else: the app works out no handicap, so there is nothing to put there
 * (docs/handicap-terms.md). `record` is what was read from ghin/{memberId},
 * already checked to be about the number the member has now.
 */
export function accountHandicap(member: AnyMember, record: unknown): { index: string; trial: boolean } | null {
  if (!seesHandicapIndex(member)) return null;
  const { index, trial } = handicapBlock(record, null);
  return { index, trial };
}

/** Whether the member is shown the way to the admin console. */
export const seesAdmin = (member: AnyMember): boolean => !!member && member.role === 'admin';

/**
 * How many notices stand, by V1's own count (its header bell): one a game,
 * none for a game that has started.
 */
export function noticeCount(notices: object[] | null | undefined, now = Date.now()): number {
  return activeNoticeCount(notices, now);
}

/** The count as a badge writes it: nothing for none, «99+» past ninety-nine (V1's bell). */
export function badgeText(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '';
  return count > 99 ? '99+' : String(Math.floor(count));
}
