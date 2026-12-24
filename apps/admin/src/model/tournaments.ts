// «Тэмцээнүүд»: tournaments/ as the console's list shows it, apart from any
// screen: V1's admin tab of the same name (src/app.js:
// renderAdminTournamentsTab), a table here. Every record is read soundly
// (@ubgolf/core: tournament-record.js), the deleted ones too: they are kept
// and can be brought back.
//
// The bands are V1's folds: what is being played, what is to come (the
// soonest first), what is over (the latest first), what was deleted (the
// latest first). What a row changes is V1's as well:
//   - the status: a word the admin pins ('upcoming', 'live', 'final'),
//     which stands over the dates until it is taken off again ('': by the
//     dates);
//   - whether the home page shows it (homeHidden);
//   - deleted: the record stays, with status 'deleted' and when; brought
//     back, it goes by its dates, for what was pinned before is not kept.
// What is the console's own: a change is stored only where what it changes
// is still what the row showed.
import { tnState } from '@ubgolf/core/tournament-list';
import { tnKind, tnRosterCount } from '@ubgolf/core/matchplay';
import { soundTournament } from '@ubgolf/core/tournament-record';
import { memberIndexes, soundMembers } from '@ubgolf/core/member-list';
import { isGender } from '@ubgolf/core/gender';
import type { Key } from '../i18n.ts';
import { dayOf } from './days.ts';
import { memberRows, type MemberRow } from './members.ts';
import { sameValue } from './news.ts';
import { shown } from './schedule.ts';

/** A list's band, in the order they stand. */
export const BANDS = ['live', 'upcoming', 'final', 'deleted'] as const;
export type Band = (typeof BANDS)[number];
/** A status an admin pins; '': none, the dates say. */
export const PINS = ['', 'upcoming', 'live', 'final'] as const;
export type Pin = (typeof PINS)[number];
/** What kind a tournament is, as its type is named; '' for a record that says none. */
export type TnType = 'stroke' | 'scramble' | 'fourball' | 'foursome' | 'match' | 'ryder' | '';

/** What a row may change, as the database had it. */
export type RowSeen = { status: unknown; homeHidden: unknown; deletedAt: unknown };
export type RowChange = { what: 'status'; to: Pin } | { what: 'home'; shown: boolean } | { what: 'delete' } | { what: 'restore' };

export type TnRow = {
  /** The key it is kept under. */
  id: string;
  name: string;
  /** Its first day and its last as the record writes them; '' for what is no day. */
  start: string;
  end: string;
  venue: string;
  type: TnType;
  players: number;
  band: Band;
  pin: Pin;
  onHome: boolean;
  /** When it was deleted; null where it was not, or the record does not say. */
  deletedAt: number | null;
  made: number;
  seen: RowSeen;
};

const TYPES: readonly string[] = ['stroke', 'scramble', 'fourball', 'foursome', 'match', 'ryder'];
/** A tournament's type. A cup is one by what it holds, whatever word it was stored with (matchplay.js: tnKind). */
export function typeOf(tn: Record<string, any>): TnType {
  if (tnKind(tn) === 'ryder') return 'ryder';
  return TYPES.includes(tn.format) ? tn.format as TnType : '';
}
/** The type's name: the formats keep their own names in both languages. */
export const TYPE_WORDS: Record<TnType, Key> = {
  stroke: 'tnTypeStroke', scramble: 'tnTypeScramble', fourball: 'tnTypeFourball', foursome: 'tnTypeFoursome', match: 'tnTypeMatch', ryder: 'tnTypeRyder', '': 'tnTypeNone',
};
export const BAND_WORDS: Record<Band, Key> = { live: 'tnLive', upcoming: 'tnUpcoming', final: 'tnFinal', deleted: 'tnDeleted' };

const own = (record: unknown, key: string): unknown => (
  record !== null && typeof record === 'object' && Object.hasOwn(record, key) ? (record as Record<string, unknown>)[key] ?? null : null
);
const day = (v: unknown) => (dayOf(v) ? (v as string) : '');
const isKey = (key: string) => key !== '' && !(key in Object.prototype);

export const pinOf = (status: unknown): Pin => ((PINS as readonly unknown[]).includes(status) ? status as Pin : '');
export const seenOf = (record: unknown): RowSeen => ({ status: own(record, 'status'), homeHidden: own(record, 'homeHidden'), deletedAt: own(record, 'deletedAt') });

/** One tournament as a row; null for what is none: no record, or what is left of a deleted one when a late stroke is written (it says no id). */
export function tnRow(id: string, record: unknown, now: number): TnRow | null {
  if (!isKey(id)) return null;
  const tn = soundTournament(record) as Record<string, any> | null;
  if (!tn || !tn.id) return null;
  const gone = tn.status === 'deleted';
  return {
    id, name: shown(tn.name), start: day(tn.startDate), end: day(tn.endDate), venue: shown(tn.venue), type: typeOf(tn),
    players: tnRosterCount(tn), band: gone ? 'deleted' : tnState(tn, now) as Band, pin: pinOf(tn.status), onHome: !tn.homeHidden,
    deletedAt: gone && typeof tn.deletedAt === 'number' ? tn.deletedAt : null, made: Number(tn.createdAt) || 0,
    seen: seenOf(record),
  };
}

const byStart = (a: TnRow, b: TnRow) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
/** What a band stands in the order of: the soonest first of what is on and to come, the latest first of what is over or deleted; of two alike the one made later first. */
const ORDER: Record<Band, (a: TnRow, b: TnRow) => number> = {
  live: byStart, upcoming: (a, b) => (a.start === '' || b.start === '' ? Number(a.start === '') - Number(b.start === '') : byStart(a, b)),
  final: (a, b) => { const [x, y] = [a.end || a.start, b.end || b.start]; return x > y ? -1 : x < y ? 1 : 0; }, deleted: (a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0),
};

/** Every tournament there is to list, band by band. */
export function tnRows(raw: unknown, now: number): TnRow[] {
  if (!raw || typeof raw !== 'object') return [];
  const rows = Object.entries(raw).flatMap(([id, record]) => tnRow(id, record, now) ?? []);
  return BANDS.flatMap(band => rows.filter(r => r.band === band).sort((a, b) => ORDER[band](a, b) || b.made - a.made));
}

/** The list with one row as it stands after a change of it: what it changed read into the record it was made of. */
export function withRow(raw: unknown, id: string, now: RowSeen | null): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const { [id]: record, ...rest } = raw as Record<string, unknown>;
  if (record === undefined || now === null) return rest;
  return { ...raw, [id]: { ...(record as Record<string, unknown>), ...now } };
}

const deleted = (seen: RowSeen) => seen.status === 'deleted';

/**
 * What a row's change writes, given what the row showed (`seen`) and what
 * the database holds now; null where somebody has changed that meanwhile:
 * nothing is stored then. The words are V1's (store.js: deleteTournament,
 * restoreTournament; app.js: the row's status and home buttons).
 */
export function changeOf(seen: RowSeen, now: RowSeen, change: RowChange, at: number): Record<string, unknown> | null {
  if (deleted(seen) !== deleted(now)) return null;
  switch (change.what) {
    case 'status': return deleted(now) || !sameValue(seen.status ?? '', now.status ?? '') ? null : { status: change.to || null };
    case 'home': return deleted(now) || !!seen.homeHidden !== !!now.homeHidden ? null : { homeHidden: !change.shown };
    case 'delete': return deleted(now) ? null : { status: 'deleted', deletedAt: at };
    case 'restore': return deleted(now) ? { status: null, deletedAt: null } : null;
  }
}

// ---- The people a roster is picked from ----

/** A member as a roster picks one: with whose tee and flight they play from (their profile's word), and their Handicap Index as GHIN last gave it. */
export type Person = MemberRow & {
  gender: 'male' | 'female' | null;
  /** «12.3», «+1.2», «NH»; '' where GHIN gave none. The club's trial copy of GHIN is not today's: `trial` says so. */
  index: string;
  trial: boolean;
};

/** The members there are, in name order; nobody's index where `ghin` was not read. */
export function peopleFrom(users: unknown, ghin: unknown): Person[] {
  const indexes = memberIndexes(soundMembers(users), ghin) as Record<string, { hi: string | number; trial: boolean }>;
  return memberRows(users).map((m) => {
    const g = own((users as Record<string, unknown>)[m.id], 'gender');
    const given = indexes[m.id];
    return { ...m, gender: isGender(g) ? g as Person['gender'] : null, index: given ? String(given.hi) : '', trial: !!given?.trial };
  });
}

/** How many a search offers at once. */
export const MOST_OFFERED = 8;
/** The members a roster may take for the words typed: active ones who are not in it (`taken`), every word somewhere in their names, GHIN number or key. */
export function offered(people: readonly Person[], query: string, taken: (id: string) => boolean): Person[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out: Person[] = [];
  for (const p of people) {
    if (p.status !== 'active' || taken(p.id) || !words.every(w => p.haystack.includes(w))) continue;
    out.push(p);
    if (out.length === MOST_OFFERED) break;
  }
  return out;
}

// ---- The addresses under «Тэмцээнүүд» ----

/** The parts of a tournament's page, in the order of its tabs. */
export const TABS = ['info', 'players', 'draw', 'media'] as const;
export type Tab = (typeof TABS)[number];
export type Place = { at: 'list' } | { at: 'new' } | { at: 'one'; id: string; tab: Tab };

/** What an address under #/tournaments names: the list, the wizard, or one tournament and which part of it. */
export function placeOf(hash: string): Place {
  const [, id = '', tab = ''] = hash.replace(/^#\/?/, '').split('/').map((part) => { try { return decodeURIComponent(part); } catch { return part; } });
  if (id === 'new') return { at: 'new' };
  // The database keeps nothing under a key with one of these letters in it, and asking for one throws.
  if (id === '' || /[.#$[\]/]/.test(id) || !isKey(id)) return { at: 'list' };
  return { at: 'one', id, tab: (TABS as readonly string[]).includes(tab) ? tab as Tab : 'info' };
}
export const addressOf = (id: string, tab: Tab = 'info') => `#/tournaments/${encodeURIComponent(id)}${tab === 'info' ? '' : `/${tab}`}`;
