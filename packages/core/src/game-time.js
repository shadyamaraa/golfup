// When a game is played and who is in it: the rules the home screen, the
// games list and the scorer all go by. Moved out of src/app.js so the V2
// mobile app reads a game the same way V1 does.

// Past games stay in History for this many days, then move to Archive.
export const ARCHIVE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
// A round ends when someone presses 🏁 on the scorer, not when the clock says
// so. Four hours after the tee time a slow group is often still on the back
// nine, so the game stays in the active feed until it is actually finished.
//
// The clock is only a safety net: a game nobody ever finishes would otherwise
// sit in the active feed for ever, so it drops out a day after its tee time.
export const ABANDON_AFTER_MS = 24 * 60 * 60 * 1000;

export function gameStartMs(g) {
  return new Date(`${g.date}T${(g.time || '00:00').padStart(5, '0')}`).getTime();
}
// Finished = the scorer pressed 🏁 (store.saveGameFinished stamps finishedAt).
export function isGameFinished(g) { return !!g?.finishedAt; }
// Where a game belongs: History/Archive, or still in the active feed. Finishing
// moves it at once; otherwise only the abandon net does. A date that will not
// parse counts as past, the way it always has.
export function isGamePast(g, now = Date.now()) {
  if (isGameFinished(g)) return true;
  const ms = gameStartMs(g);
  if (isNaN(ms)) return true;
  return now >= ms + ABANDON_AFTER_MS;
}
// Being played right now: teed off, not finished, not abandoned.
export function isGameLive(g, now = Date.now()) {
  const ms = gameStartMs(g);
  return !isNaN(ms) && now >= ms && !isGamePast(g, now);
}

// The database hands a list back as an object when its keys have gaps.
export function ensureArray(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : Object.values(val);
}

export function ensureGroups(val) {
  if (!val) return [[]];
  return Array.isArray(val) ? val : Object.values(val);
}

export function countAllPlayers(game) {
  let count = 0;
  ensureGroups(game.groups).forEach(g => { if (Array.isArray(g)) count += g.length; });
  count += ensureArray(game.waitingList).length;
  return count;
}

// In a group or on the waiting list.
export function isPlayerInGame(game, userId) {
  if (!game || !userId) return false;
  const groups = ensureGroups(game.groups);
  for (const grp of groups) {
    const players = Array.isArray(grp) ? grp : Object.values(grp || {});
    if (players.some(p => p && p.id === userId)) return true;
  }
  const wl = ensureArray(game.waitingList);
  return wl.some(p => p && p.id === userId);
}

// A member's game: they made it, play in it or wait for a place in it.
export function isMyGame(g, userId) {
  if (!g || !userId) return false;
  if (g.createdBy === userId) return true;
  return isPlayerInGame(g, userId);
}

/**
 * The member's games still to be played (or being played), soonest first:
 * [{ g, ms }]. The home screen's main card is the first one.
 */
export function myComingGames(games, userId, now = Date.now()) {
  return (games || [])
    .filter(g => g && g.status !== 'deleted' && isMyGame(g, userId) && g.date && g.time)
    .map(g => ({ g, ms: gameStartMs(g) }))
    .filter(x => !isNaN(x.ms) && !isGamePast(x.g, now))
    .sort((a, b) => a.ms - b.ms);
}
