// «Чансаа»: the club's ranking, as V1's admin page keeps it (src/app.js:
// renderAdminRankingTab; src/store.js: loadRanking, saveRanking), worked out
// apart from any screen.
//
// One place of the database, which V1's pages and the app read:
//   ranking  { updatedAt, entries: [{ rank, name, points, prevRank? }],
//              previous?: { updatedAt?, entries: [{ rank, name, points }] } }
// `entries` is the ranking, a row to a player, in the order an upload gave
// them. `prevRank` is the place a row held in the ranking the arrows are
// told against, and `previous` is that ranking. Which ranking that is, is
// the shared rule's (@ubgolf/core/ranking: mergeRankingUpload, which V1's
// page runs too): an upload in which nobody on both lists has moved is a
// correction and keeps it; any other makes the ranking it replaces the one
// before.
//
// The record is V1's, field for field: an upload is read by V1's rule
// (src/model/ranking-file.ts) and folded in by the shared one. What is the
// console's own:
//   - the ranking is listed as the app lists it (@ubgolf/core/club-ranking:
//     soundRanking): a thousand rows at most, a name on one line, points to
//     one figure after the point, and how each row moved. V1's own pages
//     write the stored words out as they are;
//   - what is stored is looked at as far as an upload reads it (currentOf):
//     a row with no name or no place is no row of the ranking before, so an
//     upload over a record that is not whole still goes in. V1's upload
//     stops on one;
//   - an upload is refused where it holds what the app would not show as it
//     is written (uploadErrors): no row, more rows than a thousand, a name
//     of more than sixty letters or with no letter in it, a place past
//     9,999, points that are neither a number nor a short word. V1 stores
//     whatever its rule reads;
//   - nothing is stored before it is seen: the page shows what an upload
//     comes to, and how the file was read, and stores it when asked. V1
//     asks with the count of rows alone;
//   - an upload that names nobody the ranking it replaces names is told
//     apart (UploadKind 'unlike'), so that the page can say before it is
//     stored that none of its rows will show how it moved. It is stored as
//     any new ranking is;
//   - an upload is stored only where the ranking is still as the page read
//     it (src/model/news.ts: ifSeen), for what it is folded into decides
//     which ranking the arrows are told against. V1 writes over whatever is
//     there.
import { MOST_PLACE, MOST_POINTS_WORD, MOST_RANKED, pointsText, soundRanking } from '@ubgolf/core/club-ranking';
import { MOST_NAME, lineOf } from '@ubgolf/core/member-list';
import { isRankingCorrection, mergeRankingUpload, rankingKey } from '@ubgolf/core/ranking';
import { isMap, numberOf } from '@ubgolf/core/record-kinds';
import { LAST_MOMENT } from './course-map.ts';
import type { FileEntry } from './ranking-file.ts';

export { MOST_NAME, MOST_PLACE, MOST_POINTS_WORD, MOST_RANKED };
/** A stored list's places are read no further than this, however long the list is. */
export const MOST_READ = 4000;
/** The longest stored points are carried into the ranking before, which nothing shows. */
export const MOST_POINTS_KEPT = 40;

// ---- What is stored ----

/** What a record holds under a name of its own. Not what it only inherits: a child the database keeps at `__proto__` comes over as its record's prototype. */
const own = (raw: unknown, key: string): unknown =>
  (raw !== null && typeof raw === 'object' && Object.hasOwn(raw, key) ? (raw as Record<string, unknown>)[key] : undefined);

/**
 * A stored list's places in their order: a list's own, or, where the
 * database hands the list over as numbered places (it does once most of a
 * list was taken out by hand), those in the order of their numbers.
 */
function placesOf(list: unknown): unknown[] {
  if (Array.isArray(list)) return Array.from({ length: Math.min(list.length, MOST_READ) }, (_, i) => own(list, String(i)));
  if (!isMap(list)) return [];
  const numbers = Object.keys(list as object).filter(k => /^(?:0|[1-9]\d{0,5})$/.test(k)).map(Number).sort((a, b) => a - b);
  return numbers.slice(0, MOST_READ).map(n => own(list, String(n)));
}

type Fields = { name: unknown; rank: unknown; points: unknown; prevRank: unknown };
/** A row's four fields, each its own; null for a place that holds no record. */
const fieldsOf = (e: unknown): Fields | null =>
  (isMap(e) ? { name: own(e, 'name'), rank: own(e, 'rank'), points: own(e, 'points'), prevRank: own(e, 'prevRank') } : null);

/** A place on the list: a whole number from 1 to MOST_PLACE, as a number or written out. */
const placeOf = (v: unknown): number | null => {
  const n = numberOf(v);
  return Number.isInteger(n) && n >= 1 && n <= MOST_PLACE ? n : null;
};
/** A moment the console can word, as a number or written out in figures. */
const momentOf = (v: unknown): number | null => {
  const n = numberOf(v);
  return n > 0 && n <= LAST_MOMENT ? n : null;
};

/** A row as the record keeps it: V1's fields. */
export type StoredEntry = { rank: number; name: string; points: string | number; prevRank?: number };
/** The ranking the arrows are told against. */
export type Before = { updatedAt: number | null; entries: StoredEntry[] };
/** The stored ranking as far as an upload reads it. */
export type Current = { updatedAt: number | null; entries: StoredEntry[]; previous: Before | null };

/** Stored points as they are carried on: a number, or a word that is not long. */
const pointsOf = (v: unknown): string | number => (
  typeof v === 'number' ? (Number.isFinite(v) ? v : '') : typeof v === 'string' && v.length <= MOST_POINTS_KEPT ? v : ''
);

/** A stored list's rows that have a name and a place; `moved`: with the place each held before, where it holds one. */
function storedEntries(list: unknown, moved: boolean): StoredEntry[] {
  const out: StoredEntry[] = [];
  for (const place of placesOf(list)) {
    const f = fieldsOf(place);
    if (!f) continue;
    const name = lineOf(f.name, MOST_NAME);
    const rank = placeOf(f.rank);
    if (name === '' || rank === null) continue;
    const entry: StoredEntry = { rank, name, points: pointsOf(f.points) };
    const before = moved ? placeOf(f.prevRank) : null;
    if (before !== null) entry.prevRank = before;
    out.push(entry);
  }
  return out;
}

/** The ranking before as the record keeps it; null where it keeps none, or one with no row in it. */
function beforeOf(raw: unknown): Before | null {
  if (!isMap(raw)) return null;
  const entries = storedEntries(own(raw, 'entries'), false);
  return entries.length ? { updatedAt: momentOf(own(raw, 'updatedAt')), entries } : null;
}

/**
 * ranking/ as an upload reads it: the rows that have a name and a place,
 * and the ranking before. A row with neither stands in the list (rankingOf)
 * but has no place to be held against, so it is none of the ranking an
 * upload is folded into.
 */
export function currentOf(raw: unknown): Current {
  return {
    updatedAt: momentOf(own(raw, 'updatedAt')),
    entries: storedEntries(own(raw, 'entries'), true),
    previous: beforeOf(own(raw, 'previous')),
  };
}

// ---- The list ----

/** How a row moved since the ranking before: up or down and by how many places, the same place, or new to the list. */
export type Move = { dir: 'up' | 'down' | 'same' | 'new'; by: number };
/** A row as it is listed: its place (null for none), its name, its points as they are shown ('' for none) and how it moved (null: nothing to say). */
export type Row = { place: number | null; name: string; points: string; move: Move | null };
export type Moves = { up: number; down: number; same: number; fresh: number };
export type Ranking = {
  /** When it was uploaded; null where the record does not say. */
  updatedAt: number | null;
  /** The rows as the app lists them: MOST_RANKED at most. */
  rows: Row[];
  /** Does the record hold more rows than are listed. */
  more: boolean;
  /** How many of the rows listed moved each way. */
  moves: Moves;
  /**
   * The ranking the moves are told against: when it was uploaded; 'undated'
   * where the record does not say of when, or keeps no ranking before while
   * a row's move is told all the same (rows hold the places they had, saved
   * before the ranking before was kept); null where there is no ranking
   * before and nothing is told of any row.
   */
  against: number | 'undated' | null;
};

/** ranking/ as the page lists it. */
export function rankingOf(raw: unknown): Ranking {
  const fields = placesOf(own(raw, 'entries')).map(fieldsOf);
  const rows = (soundRanking({ entries: fields }) as { rows: Row[] }).rows;
  const moves: Moves = { up: 0, down: 0, same: 0, fresh: 0 };
  for (const r of rows) {
    if (r.move) moves[r.move.dir === 'new' ? 'fresh' : r.move.dir] += 1;
  }
  const named = fields.filter(f => f !== null && lineOf(f.name, MOST_NAME) !== '').length;
  const before = beforeOf(own(raw, 'previous'));
  // A row's move is told (a new row's too) only where some row holds the place it had before.
  const told = rows.some(r => r.move !== null);
  return {
    updatedAt: momentOf(own(raw, 'updatedAt')),
    rows,
    more: named > rows.length,
    moves,
    against: before ? before.updatedAt ?? 'undated' : told ? 'undated' : null,
  };
}

// ---- An upload ----

/** What an upload is refused for, each with how many rows it is about and the first of them. */
export type UploadError =
  | { kind: 'empty' }
  | { kind: 'many'; n: number }
  | { kind: 'name-figures' | 'name-long'; n: number; name: string }
  | { kind: 'place'; n: number; name: string; place: number }
  | { kind: 'points'; n: number; name: string; points: string };

/**
 * What a file's rows are refused for; none where they can be stored. Every
 * row must be one the app shows as it is written: a name of sixty letters
 * at most with a letter in it (a column of figures read as the names is the
 * mark of a file whose columns were not told rightly), a place up to
 * MOST_PLACE, and points that are none, a number, or a short word.
 */
export function uploadErrors(entries: FileEntry[]): UploadError[] {
  if (entries.length === 0) return [{ kind: 'empty' }];
  const errors: UploadError[] = [];
  if (entries.length > MOST_RANKED) errors.push({ kind: 'many', n: entries.length });
  const figures = entries.filter(e => !/\p{L}/u.test(e.name));
  if (figures.length) errors.push({ kind: 'name-figures', n: figures.length, name: figures[0].name });
  const long = entries.filter(e => lineOf(e.name, MOST_NAME) !== e.name);
  if (long.length) errors.push({ kind: 'name-long', n: long.length, name: long[0].name });
  const places = entries.filter(e => placeOf(e.rank) === null);
  if (places.length) errors.push({ kind: 'place', n: places.length, name: places[0].name, place: places[0].rank });
  const points = entries.filter(e => e.points !== '' && pointsText(e.points) === '');
  if (points.length) errors.push({ kind: 'points', n: points.length, name: points[0].name, points: points[0].points });
  return errors;
}

/** How many rows are named as another row is: the shared rule tells a player by the name, so such rows are held against one another's places. */
export function namedTwice(entries: FileEntry[]): number {
  const seen = new Map<string, number>();
  for (const e of entries) seen.set(rankingKey(e.name), (seen.get(rankingKey(e.name)) ?? 0) + 1);
  return entries.filter(e => (seen.get(rankingKey(e.name)) ?? 0) > 1).length;
}

/** The record as it is stored: V1's fields, and nothing that holds no value, so that it is what the database hands back. */
export type RankingRecord = { updatedAt: number; entries: StoredEntry[]; previous?: { updatedAt?: number; entries: StoredEntry[] } };
/**
 * What an upload is to the ranking it is folded into: the first there is, a
 * correction of it, a new ranking after it, or ('unlike') a new ranking that
 * names nobody the one it replaces names. That one is stored as any new
 * ranking is, but no row of it has a place to be held against: a sheet that
 * writes its names another way than the last one did reads so.
 */
export type UploadKind = 'first' | 'correction' | 'new' | 'unlike';
export type Upload = {
  kind: UploadKind;
  /** What is stored. */
  record: RankingRecord;
  /** The ranking as it is listed once that is stored. */
  ranking: Ranking;
};

/** A row's three fields: V1's own, without the place it held before. */
type Bare = Pick<StoredEntry, 'rank' | 'name' | 'points'>;
const bare = (e: Bare): Bare => ({ rank: e.rank, name: e.name, points: e.points });

/** What the shared rule hands over for an upload: the ranking, and the ranking its moves are told against. */
export type Merged = {
  updatedAt: number;
  entries: (Bare & { prevRank?: number | null })[];
  previous?: { updatedAt?: number | null; entries: Bare[] } | null;
};

/**
 * What the shared rule hands over, as the record that is stored: V1's
 * fields and no other, and nothing that holds no value. A place before that
 * is none, a ranking before with no moment or with no row: the database
 * keeps no such thing, and what is stored is held against what the database
 * hands back (src/model/news.ts: ifSeen).
 */
export function recordOf(merged: Merged): RankingRecord {
  const record: RankingRecord = {
    updatedAt: merged.updatedAt,
    entries: merged.entries.map(e => (e.prevRank === undefined || e.prevRank === null ? bare(e) : { ...bare(e), prevRank: e.prevRank })),
  };
  const before = merged.previous;
  if (before && before.entries.length) {
    record.previous = before.updatedAt === null || before.updatedAt === undefined
      ? { entries: before.entries.map(bare) }
      : { updatedAt: before.updatedAt, entries: before.entries.map(bare) };
  }
  return record;
}

/**
 * A file's rows folded into the ranking as the page read it (`raw`), by the
 * shared rule: the record to store, with `now` as the moment of the upload.
 */
export function uploadOf(raw: unknown, entries: FileEntry[], now: number): Upload {
  const current = currentOf(raw);
  const record = recordOf(mergeRankingUpload(current, entries, now) as Merged);
  const names = new Set(current.entries.map(e => rankingKey(e.name)));
  return {
    // With no row that stands the shared rule keeps nothing of what was there: not a ranking before it either.
    kind: current.entries.length === 0 ? 'first'
      : isRankingCorrection(current.entries, entries) ? 'correction'
        : entries.some(e => names.has(rankingKey(e.name))) ? 'new' : 'unlike',
    record,
    ranking: rankingOf(record),
  };
}
