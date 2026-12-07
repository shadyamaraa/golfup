// packages/core/src/notices.js
// A member's notifications (notifications/{memberId}), as far as counting
// them goes. Pure — no Firebase, no DOM.
//
// A notice about a game is over once the game has started: nothing in it is
// left to answer, and V1's list removes it. Several notices about one game
// count as one, as the list shows them — an invitation, then «joined»,
// «changed» and the rest folded under it.
//
// V1's header bell and the V2 app's Account tab both show this count, so it
// is worked out here, once.

/** Whether a notice is about a game that has already started. One that names no game never is. */
export function noticeExpired(notice, now = Date.now()) {
  if (!notice || !notice.gameDate || !notice.gameTime) return false;
  // An unreadable date compares as not-a-number: neither past nor still to come.
  return new Date(`${notice.gameDate}T${String(notice.gameTime).padStart(5, '0')}`).getTime() < now;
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
