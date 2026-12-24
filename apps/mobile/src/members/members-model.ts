// What the members' list (17 · Гишүүд) shows, worked out from the data alone
// so that it can be tested without a phone. The rules — who is listed, the
// circles the list is cut by, a member's bank details as they are shown and
// copied — are the shared ones (@ubgolf/core/member-list, over V1's own
// page); here they are turned into the list's rows and its words.
//
// The list's own, which V1's page does not have:
//   · a member is named as everywhere in the app — «Б. Тэмүүлэн» — with the
//     nickname under it, or the whole name where there is no other;
//   · the list runs by given name, as the picker's does, and a name typed
//     is looked for as the picker looks for one: in any part of a member's
//     names, those that begin with it first;
//   · a search looks through every member, whatever circle is open;
//   · a Handicap Index® is shown only to a viewer who is shown GHIN® (the
//     trial switch), and only the one GHIN® gave: the app works out none.
import { GHIN_STAGE, ghinVisibleTo } from '@ubgolf/core/ghin';
import { byKey } from '@ubgolf/core/member-coaching';
import { bankLabel, bothText, circleNames, circleTabs, memberIndexes, membersIn, noBank, soundBank, soundCircles, soundMembers } from '@ubgolf/core/member-list';
import { mergeMember } from '@ubgolf/core/member-record';
import { isMap } from '@ubgolf/core/record-kinds';
import { matchesName } from '../create/wizard-model.ts';
import type { Lang } from '../i18n/dates.ts';
import { MARK, formatHandicapIndex } from '../i18n/marks.ts';
import type { T } from '../play/list-model.ts';
import { initials, shortName } from '../play/names.ts';

// ---- What the shared rule answers with ----

/** A member as the shared rule lists them: the words of the record, '' where it has none. */
export type Listed = {
  id: string; firstName: string; lastName: string; username: string; name: string; fullName: string; communities: string[]; ghinNumber: string;
};
export type Circle = { id: string; label: string };
type Cut = { id: string | null; label: string; count: number };
type Bank = { bank: string; account: string; iban: string };

// ---- The members, each with the words of their row ----

/**
 * A listed member and what their row says whatever tab is open, whatever is
 * searched for and whoever follows whom.
 */
export type Entry = {
  member: Listed;
  /** «Б. Тэмүүлэн»; for a member with no given name, the nickname, else the name the record has. */
  name: string;
  /** Under the name, where it says more: the nickname, else the whole name. */
  sub: string;
  /** «БТ». */
  initials: string;
  /** The whole name as V1 writes it — the given name, then the family name; '' where it says no more than `name`. */
  whole: string;
  /** What the list runs by, and what a name typed is first held against: the given name, in small letters. */
  key: string;
};

const fold = (v: string) => v.trim().toLocaleLowerCase();

/** Every member there is to list, in the list's order: by given name, and two of one name by their keys. */
export function listEntries(directory: unknown): Entry[] {
  return (soundMembers(directory) as Listed[]).map((member): Entry => {
    // V1's order of a whole name (member-record.js: memberName): the two parts where the record has them.
    const whole = [member.firstName, member.lastName].filter(Boolean).join(' ') || member.fullName || member.name || member.username;
    const short = shortName(member);
    const name = short !== '—' ? short : whole || '—';
    return {
      member,
      name,
      sub: [member.username, whole].find(v => v && v !== name) || '',
      initials: initials(member, whole),
      whole: whole !== name ? whole : '',
      key: fold(member.firstName || member.username || member.name || member.fullName || member.lastName),
    };
  }).sort((a, b) => a.key.localeCompare(b.key) || byKey(a.member.id, b.member.id));
}

// ---- A Handicap Index® ----

type Viewer = { id: string; role?: string; communities?: unknown } | null | undefined;

/**
 * Whether the viewer is shown the other members' Handicap Index®: the trial
 * switch (@ubgolf/core/ghin: GHIN_STAGE), the same for V1 and the app. The
 * indexes are read only for such a viewer.
 */
export const seesIndexes = (viewer: Viewer): boolean => !!viewer && ghinVisibleTo(GHIN_STAGE, viewer);

export type Indexes = Record<string, { index: string; trial: boolean }>;

/**
 * The listed members' Handicap Index®, each as the guide writes it («8.7»,
 * «+1.2», «NH»; «12.3M» where the committee has set it, the letter as GHIN®
 * writes it), from ghin/ as the database handed it over. A member GHIN® gave
 * none for is not in the answer, and neither is one whose index is withdrawn
 * («WD»).
 */
export function listIndexes(entries: Entry[], ghin: unknown): Indexes {
  const read = memberIndexes(entries.map(e => e.member), ghin) as Record<string, { hi: string | number; trial: boolean }>;
  const out: Indexes = {};
  for (const id of Object.keys(read)) {
    const index = formatHandicapIndex(read[id].hi);
    if (index !== '—') out[id] = { index, trial: read[id].trial };
  }
  return out;
}

// ---- The list ----

export type MemberTab = {
  /** What tells the tabs apart: «Бүх тоглогч» has a key no circle's can be. */
  key: string;
  /** The circle the tab shows, or null: every member. */
  circle: string | null;
  label: string;
  count: number;
  on: boolean;
};

export type MemberRow = {
  id: string;
  name: string;
  sub: string;
  initials: string;
  /** The viewer's own row: «ТА», on yellow, and no star. */
  you: boolean;
  /** They follow the viewer: «ДАГАГЧ». */
  follower: boolean;
  /** The viewer follows them: the star is filled. */
  following: boolean;
  /**
   * Their Handicap Index® in its column: «8.7»; «–» for a member GHIN® gave
   * none; '' while the indexes are not read — and where the column is not
   * drawn at all.
   */
  index: string;
  /** The row as a screen reader says it. */
  said: string;
};

export type MembersPage = {
  tabs: MemberTab[];
  rows: MemberRow[];
  /** Why there is no row: nobody answers to the name, or nobody is in the circle. null where there are rows. */
  empty: 'search' | 'none' | null;
  /** The H.I.™ column is drawn. */
  showsIndex: boolean;
  /** An index on the list comes from GHIN®'s trial copy: not today's figures. */
  trial: boolean;
};

/** Whether a member is under a key of who follows whom, as V1 reads it: anything kept there but nothing. */
const kept = (map: unknown, id: string): boolean => isMap(map) && Object.hasOwn(map as object, id) && !!(map as Record<string, unknown>)[id];

/** What is typed, as it is looked for: no space around it, one between its words. */
const searchOf = (text: string) => fold(text).replace(/\s+/g, ' ');

/**
 * The list as it is drawn. `circle` is the tab the member pressed — a
 * circle, or null for «Бүх тоглогч», which the list opens on — and it is
 * «Бүх тоглогч» again where that circle is no longer among the tabs. A
 * search looks through every member, so while a name is typed the tab that
 * is drawn as chosen is «Бүх тоглогч».
 *
 * `follows` and `followers` are the viewer's own, as the database handed
 * them over; `indexes` is listIndexes(), or undefined while ghin/ is not
 * read.
 */
export function membersPage({ entries, circles, viewer, follows, followers, indexes, circle, search, t }: {
  entries: Entry[]; circles: unknown; viewer: Viewer; follows: unknown; followers: unknown; indexes: Indexes | undefined;
  circle: string | null; search: string; t: T;
}): MembersPage {
  const viewerId = viewer?.id || '';
  const members = entries.map(e => e.member);
  const cut = circleTabs({ members, viewerId, viewer, circles: soundCircles(circles) }) as Cut[];
  const q = searchOf(search);
  const shown = q === '' && circle !== null && cut.some(c => c.id === circle) ? circle : null;
  const tabs = cut.map((c): MemberTab => ({
    key: c.id === null ? 'all' : `in:${c.id}`, circle: c.id, label: c.id === null ? t('mbAll') : c.label, count: c.count, on: c.id === shown,
  }));

  let list: Entry[];
  if (q !== '') {
    const found = entries.filter(e => matchesName(e.member, q) || fold(e.member.fullName).replace(/\s+/g, ' ').includes(q));
    // Those whose own name begins with what was typed come before those it only turns up in.
    const near = (e: Entry) => e.key.startsWith(q) || fold(e.member.username).startsWith(q);
    list = [...found.filter(near), ...found.filter(e => !near(e))];
  } else if (shown === null) {
    list = entries;
  } else {
    const inside = new Set((membersIn(members, shown) as Listed[]).map(m => m.id));
    list = entries.filter(e => inside.has(e.member.id));
  }

  const showsIndex = seesIndexes(viewer);
  let trial = false;
  const rows = list.map((e): MemberRow => {
    const id = e.member.id;
    const you = id === viewerId;
    const follower = !you && kept(followers, id);
    const read = showsIndex && indexes ? indexes[id] : undefined;
    if (read?.trial) trial = true;
    const index = !showsIndex || !indexes ? '' : read ? read.index : '–';
    return {
      id,
      name: e.name,
      sub: e.sub,
      initials: e.initials,
      you,
      follower,
      following: !you && kept(follows, id),
      index,
      said: [e.name, you ? t('you') : '', e.sub, follower ? t('mbFollower') : '', read ? `${MARK.handicapIndex} ${read.index}` : ''].filter(Boolean).join(', '),
    };
  });
  return { tabs, rows, empty: rows.length ? null : q !== '' ? 'search' : 'none', showsIndex, trial };
}

// ---- A member's own panel ----

/** What the read of a member's bank details has come to: `kept` is what the three places hold. */
export type BankRead = { state: 'reading' } | { state: 'failed' } | { state: 'read'; kept: unknown };

export type SheetFact = { key: 'whole' | 'username' | 'circles'; label: string; value: string };
export type BankLine = {
  key: 'bank' | 'account' | 'iban';
  label: string;
  /** As it is shown: «–» for none. */
  value: string;
  /** What «Хуулах» copies — the very letters shown; '' where there is nothing to copy. */
  copy: string;
};
export type MemberSheet = {
  id: string;
  name: string;
  initials: string;
  you: boolean;
  /** Who the member is, as far as the title does not say it: the whole name, the nickname, their circles. */
  facts: SheetFact[];
  bank:
    | { state: 'reading' | 'failed' | 'none' }
    /** `both`: what «Данс + IBAN хуулах» copies; '' where the button is not there. */
    | { state: 'read'; lines: BankLine[]; both: string };
};

/**
 * The panel of one member: who they are, and their bank details as far as
 * they are read. `record` is the member's public record as the database
 * handed it over — a record not yet moved keeps its bank there, and the
 * private half wins where it has the place (member-record.js: mergeMember,
 * as V1 puts the two together).
 */
export function memberSheet({ entry, record, bank, circles, viewerId, lang, t }: {
  entry: Entry; record: unknown; bank: BankRead; circles: unknown; viewerId: string; lang: Lang; t: T;
}): MemberSheet {
  const names = circleNames(entry.member, soundCircles(circles)) as string[];
  const facts: SheetFact[] = [];
  if (entry.whole) facts.push({ key: 'whole', label: t('mbWhole'), value: entry.whole });
  if (entry.member.username && entry.member.username !== entry.name) facts.push({ key: 'username', label: t('mbUsername'), value: entry.member.username });
  if (names.length) facts.push({ key: 'circles', label: t('communities'), value: names.join(', ') });
  const head = { id: entry.member.id, name: entry.name, initials: entry.initials, you: entry.member.id === viewerId, facts };
  if (bank.state !== 'read') return { ...head, bank: { state: bank.state } };
  const sound = soundBank(mergeMember(isMap(record) ? record : null, isMap(bank.kept) ? bank.kept : null)) as Bank;
  if (noBank(sound)) return { ...head, bank: { state: 'none' } };
  const named = bankLabel(sound.bank, lang === 'mn' ? 'mn' : 'en') as string;
  return {
    ...head,
    bank: {
      state: 'read',
      lines: [
        { key: 'bank', label: t('mbBank'), value: named || '–', copy: '' },
        { key: 'account', label: t('mbAccount'), value: sound.account || '–', copy: sound.account },
        { key: 'iban', label: t('mbIban'), value: sound.iban || '–', copy: sound.iban },
      ],
      both: bothText(sound) as string,
    },
  };
}
