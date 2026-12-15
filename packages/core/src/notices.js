// packages/core/src/notices.js
// A member's notifications (notifications/{memberId}): which still stand,
// how many, and how several about one game fold into one row. Pure — no
// Firebase, no DOM.
//
// A notice about a game is over once the game has started: nothing in it is
// left to answer, and V1's list removes it. Several notices about one game
// count as one, as the list shows them — an invitation, then «joined»,
// «changed» and the rest folded under it.
//
// V1's header bell and home list go by these rules, and the V2 app's notices
// screen is built on the same ones, so they are worked out here, once.
//
// Anyone can write under notifications/, so nothing here trusts a record to
// be whole: a hole in the list, a missing field or one of the wrong kind is
// read past, never stopped on.

/**
 * When the game (or the tee time, or the round) a notice is about starts, on
 * this device's clock. null for a notice that names no start, or one whose
 * date cannot be read.
 */
export function noticeStartMs(notice) {
  if (!notice || !notice.gameDate || !notice.gameTime) return null;
  const ms = new Date(`${notice.gameDate}T${String(notice.gameTime).padStart(5, '0')}`).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** Whether a notice is about a game that has already started. One that names no game never is. */
export function noticeExpired(notice, now = Date.now()) {
  // An unreadable date is neither past nor still to come.
  const start = noticeStartMs(notice);
  return start !== null && start < now;
}

/** How many notices still stand: one a game, and one for each that names no game. */
export function activeNoticeCount(notices, now = Date.now()) {
  if (!notices) return 0;
  const fresh = notices.filter(n => {
    if (!n) return false;
    if (!n.gameDate || !n.gameTime) return true;
    return new Date(`${n.gameDate}T${String(n.gameTime).padStart(5, '0')}`).getTime() >= now;
  });
  return new Set(fresh.map(n => n.gameId || n.id)).size;
}

// ---- One row a game ----

/**
 * Which of a game's notices leads its row: the one the member most needs to
 * know. An invitation before a new game, a cancelled game before a changed
 * one, and who joined or left last.
 */
export const NOTICE_RANK = Object.freeze({ invite: 0, new_game: 1, game_deleted: 2, game_updated: 3, player_joined: 4, player_left: 5 });

// A kind nobody ranked comes last. Asked of the table's own keys only: a
// notice whose kind is «constructor» is not a kind the table knows.
const rankOf = (n) => (n && Object.prototype.hasOwnProperty.call(NOTICE_RANK, n.type) ? NOTICE_RANK[n.type] : 9);
const madeAt = (n) => (n && n.createdAt) || 0;

/** Sorts the notices of one row: the one that leads first — by kind, then the newest. */
export function leadOrder(a, b) {
  return (rankOf(a) - rankOf(b)) || (madeAt(b) - madeAt(a));
}

/**
 * V1's list: one row a game, newest first. Each row is its leading notice,
 * with `groupIds` — every notice folded into it, so that dismissing the row
 * clears them all — and `extraCount`, how many are folded under the leader.
 * A notice that names no game is a row of its own.
 */
export function noticeGroups(notices) {
  const byGame = new Map();
  for (const n of notices || []) {
    if (!n) continue;
    const key = n.gameId || n.id;
    if (!byGame.has(key)) byGame.set(key, []);
    byGame.get(key).push(n);
  }
  return [...byGame.values()].map(group => {
    group.sort(leadOrder);
    return { ...group[0], groupIds: group.map(n => n.id), extraCount: group.length - 1 };
  }).sort((a, b) => madeAt(b) - madeAt(a));
}

// ---- Notices that carry their own words ----

/**
 * A tournament's notices — an M Cup result, a stroke-play tee time, a
 * published draw — and a lesson's are written whole by whoever sends them
 * (`title`, `body`) and point at a tournament or a page, not at a game.
 */
export const WORDED_NOTICE_TYPES = Object.freeze(['mcup', 'tn_tee', 'tn_sched']);

export function noticeHasOwnWords(notice) {
  return !!notice && WORDED_NOTICE_TYPES.includes(notice.type);
}

/**
 * The page of the app a notice opens, when it names one: '#/coaching'. The
 * notifications node is written by browsers, so only a plain route is taken —
 * '' for anything else (an address, a script, a route with a query).
 */
export function noticePage(notice) {
  const link = String(notice?.link || '');
  return /^#\/[a-z][\w/-]*$/i.test(link) ? link : '';
}
