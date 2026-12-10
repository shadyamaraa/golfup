// What the ranking (18 · Чансаа ба статистик, the «Чансаа» tab) shows,
// worked out from the data alone so that it can be tested without a phone.
// The rules — what a row is, its place, its points, how it moved since the
// ranking before, which row is the member's own — are the shared ones
// (@ubgolf/core/club-ranking, over V1's own page); here they are turned into
// the page's lines and its words.
//
// The page's own, which V1's does not have:
//   · the member's own place over the list, and their row marked in it;
//   · the list a page at a time — twenty rows, and «Цааш үзэх» for the next,
//     as a tournament's board has it;
//   · the day of the upload as the phone's calendar has it, with its weekday
//     (V1 writes the day it was in London);
//   · a column only where some row has something to stand in it.
import { rankingMine, soundRanking } from '@ubgolf/core/club-ranking';
import { TN_PAGE_SIZE } from '@ubgolf/core/tournament-page';
import { wholeDay, type Lang } from '../i18n/dates.ts';
import type { Key } from '../i18n/index.ts';
import type { T } from '../play/list-model.ts';

// ---- The screen's tabs ----

export type RankTab = 'ranking' | 'holes' | 'stats';

/**
 * The screen's tabs in their order (design canvas, 18). `own`: the app has
 * the tab's page. The two that are not its own yet — the eagles and birdies
 * hole by hole, the season's figures — are one page in V1 (STATS_PAGE),
 * which a press on either opens.
 */
export const RANK_TABS: { key: RankTab; label: Key; own: boolean }[] = [
  { key: 'ranking', label: 'rankingTitle', own: true },
  { key: 'holes', label: 'pubHoles', own: false },
  { key: 'stats', label: 'statsTab', own: false },
];

/** V1's page for the tabs the app does not have its own of yet. */
export const STATS_PAGE = '/stats';

// ---- The ranking ----

/** A page of the list: as many rows as a page of a tournament's board. */
export const RANK_PAGE: number = TN_PAGE_SIZE;

/** How a row stands against the place it held before; `by` is how many places, 0 where that is not said. */
export type Move = { dir: 'up' | 'down' | 'same' | 'new'; by: number };

/** The ranking as the shared rule reads it (club-ranking.js: soundRanking). */
export type Ranking = {
  updatedAt: number | null;
  rows: { place: number | null; name: string; points: string; move: Move | null }[];
};

/** ranking/, as the database handed it over, read as far as it can be. */
export const readRanking = (raw: unknown): Ranking => soundRanking(raw) as Ranking;

/** Somebody the ranking may name: the member's record, as far as it holds names. */
export type Viewer = { firstName?: unknown; lastName?: unknown; fullName?: unknown; name?: unknown } | null | undefined;

export type RankRow = {
  /** Which row of the list this is: rows have no key of their own, and two may carry one name. */
  key: string;
  /** «12»; '' for a row with no place. */
  place: string;
  /** One of the first three places. */
  top: boolean;
  name: string;
  /** The member's own row. */
  mine: boolean;
  /** «254.0»; '' for none. */
  points: string;
  move: Move | null;
  /** The row as a screen reader says it. */
  label: string;
};

/** The member's own place, over the list. */
export type MyRank = {
  /** «12», or «–» for a row with no place. */
  place: string;
  move: Move | null;
  points: string;
  label: string;
};

export type RankingPage = {
  /** 'empty': the ranking has no row to show. */
  state: 'ok' | 'empty';
  /** «Шинэчлэгдсэн: 5-р сарын 10 · Ням»; '' where the record does not say when. */
  updated: string;
  mine: MyRank | null;
  /** Some row of the whole list has points, a movement. A column with nothing to stand in it is left out. */
  hasPoints: boolean;
  hasMoves: boolean;
  /**
   * The longest place and the longest points of the whole list, in letters:
   * the columns are as wide as these need from the first page on, so that
   * no page brought after it moves them.
   */
  placeLetters: number;
  pointsLetters: number;
  /** The rows shown: the list's first `limit`. */
  rows: RankRow[];
  /** How many rows of the list are not shown yet. */
  rest: number;
};

/** How a row moved, in words; null where there is nothing to say aloud. */
function movedWords(move: Move | null, t: T): string | null {
  if (!move || move.dir === 'same') return null;
  if (move.dir === 'new') return t('rkNew');
  return t(move.dir === 'up' ? 'tnMovedUp' : 'tnMovedDown', { n: move.by });
}

/**
 * The «Чансаа» tab. `at` is the moment the ranking was read, on the phone's
 * clock: the day of the upload is said without its year for as long as that
 * is this year. `limit` is how many rows are shown.
 */
export function rankingPage({ ranking, viewer, at, lang, limit, t }: {
  ranking: Ranking; viewer: Viewer; at: number; lang: Lang; limit: number; t: T;
}): RankingPage {
  const all = ranking.rows;
  const mineAt = rankingMine(all, viewer) as number;
  const shown = Math.max(0, Math.min(all.length, Math.floor(limit) || 0));
  const points = (v: string) => `${t('spPoints')} ${v}`;

  const rows = all.slice(0, shown).map((row, i): RankRow => {
    const mine = i === mineAt;
    return {
      key: String(i),
      place: row.place === null ? '' : String(row.place),
      top: row.place !== null && row.place <= 3,
      name: row.name,
      mine,
      points: row.points,
      move: row.move,
      label: [
        row.place === null ? null : `${t('tnPos')} ${row.place}`,
        row.name,
        mine ? t('you') : null,
        row.points ? points(row.points) : null,
        movedWords(row.move, t),
      ].filter(Boolean).join(', '),
    };
  });

  const own = mineAt >= 0 ? all[mineAt] : null;
  const ownPlace = own ? (own.place === null ? '–' : String(own.place)) : '';
  // '' where the record does not say when: no moment has no day.
  const updated = wholeDay(ranking.updatedAt, new Date(at), lang);

  return {
    state: all.length ? 'ok' : 'empty',
    updated: updated ? `${t('rankingUpdated')}: ${updated}` : '',
    mine: own ? {
      place: ownPlace,
      move: own.move,
      points: own.points,
      label: [`${t('tnYourPos')} ${ownPlace}`, movedWords(own.move, t), own.points ? points(own.points) : null].filter(Boolean).join(', '),
    } : null,
    hasPoints: all.some(row => row.points !== ''),
    hasMoves: all.some(row => row.move !== null),
    placeLetters: Math.max(0, ...all.map(row => (row.place === null ? 0 : String(row.place).length))),
    pointsLetters: Math.max(0, ...all.map(row => Array.from(row.points).length)),
    rows,
    rest: all.length - shown,
  };
}
