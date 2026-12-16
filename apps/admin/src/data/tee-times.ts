// «Цаг захиалга»: the reads and the REAL writes behind it. games/ is read
// whole, as V1's admin and the caddie board read it; the club's tee sheet,
// its bookings and their cancels go through the functions V1's site calls
// for them (functions/index.js: mtbogdProxy, cancelGameBooking), sent to
// their own addresses as the app sends them — the console is not served from
// the site whose rewrites V1 relies on.
//
// Everything here is real: a tee time made here is a tee time at the club in
// the member's name, a game in the member's name in the production database,
// and notices to real members; a cancel gives the club's tee time up for
// good. There is no test system behind any of it. Never call these from a
// dev container: try the page with a stand-in for this module, and the
// database writes on the emulator with the club stood in for.
import { get, onValue, push, ref, set, update, type DatabaseReference } from 'firebase/database';
import { cancelBooking, confirmBooking, createHold, getTeeTimes, setBookingApi } from '@ubgolf/core/booking';
import { createGame, noticeRecord, storedUsername } from '@ubgolf/core/game-create';
import { deleteGame, retryCancel } from '@ubgolf/core/game-edit';
import { isAddress } from '@ubgolf/core/member-coaching';
import { sessionMember } from '@ubgolf/core/member-session';
import { change } from './change';
import { db, FUNCTIONS_URL } from './firebase';
import { untilStored } from './pending';
import { gameAt, gamesOf, markedDeleted, type TeeSlot } from '../model/tee-times';

setBookingApi({
  proxy: `${FUNCTIONS_URL}/mtbogdProxy`,
  syncPlayers: `${FUNCTIONS_URL}/syncBookingPlayers`,
  cancel: `${FUNCTIONS_URL}/cancelGameBooking`,
});

// How long the club is waited for. The function behind these calls answers
// within a minute or is cut off (the app waits the same): past that none is
// coming. A tee sheet is only read, and is asked for again sooner.
const SHEET_WAIT_MS = 30_000;
const BOOKING_WAIT_MS = 70_000;

/** No answer in time: rejects as a request that got none (no status), which the shared code reads as «not known». */
function within<T>(ms: number, promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(v => { clearTimeout(timer); resolve(v); }, e => { clearTimeout(timer); reject(e); });
  });
}

/** games/, whole, at once and at every change; `failed` when it cannot be read. Hands back the way to stop. */
export function onGames(cb: (raw: unknown) => void, failed: (e: unknown) => void): () => void {
  return onValue(ref(db, 'games'), s => cb(s.val()), failed);
}

/**
 * A day's tee times at the club for a round of 18 or 9 — free and taken,
 * each with its price and the seats it has left; one seat is asked for, the
 * organiser's own. Read once a minute at most for the same day and round.
 */
const sheets = new Map<string, { at: number; promise: Promise<TeeSlot[]> }>();
export function loadTeeSheet(date: string, holes: 18 | 9, now = Date.now()): Promise<TeeSlot[]> {
  const key = `${date}|${holes}`;
  const hit = sheets.get(key);
  if (hit && now - hit.at < 60_000) return hit.promise;
  const promise = within(SHEET_WAIT_MS, getTeeTimes(date, 1, holes) as Promise<{ times?: TeeSlot[] } | null>)
    .then(data => (Array.isArray(data?.times) ? data.times : []))
    .catch((e) => { sheets.delete(key); throw e; });
  sheets.set(key, { at: now, promise });
  return promise;
}
/** A booking was tried or cancelled: the sheet is no longer what was read. */
export const forgetTeeSheets = () => sheets.clear();

/** A member, both halves of their record as the app's session puts them together: their names, role, phone and club code. */
async function memberNow(id: string) {
  if (!isAddress(id)) throw new Error('no such member');
  const [pub, priv] = await Promise.all([
    get(ref(db, `users/${id}`)),
    get(ref(db, `userPrivate/${id}`)).then(s => s.val(), () => null),
  ]);
  const m = sessionMember(pub.exists() ? pub.val() : null, priv, id) as Record<string, any> | null;
  if (!m) throw new Error('no such member');
  return m;
}

const saveGame = (game: Record<string, any>) => untilStored(() => update(ref(db, `games/${game.id}`), game));
const pushTo = (at: DatabaseReference, entry: object) => untilStored(() => push(at, entry).then(() => undefined));
/** A notice as V1 and the app keep one: notifications/{member}/{its own id}. */
const sendNotice = (memberId: string, notice: object) => {
  const record = noticeRecord(notice) as { id: string };
  return untilStored(() => set(ref(db, `notifications/${memberId}/${record.id}`), record));
};
async function loadFollowerIds(memberId: string): Promise<string[]> {
  const snap = await get(ref(db, `followers/${memberId}`));
  return snap.exists() ? Object.keys(snap.val() as object) : [];
}

type Input = Parameters<typeof createGame>[0];
export type GameForm = Input['form'];
export type Resume = NonNullable<Input['resume']>;
export type Made = Awaited<ReturnType<typeof createGame>>;

/**
 * Make a tee time for a member, by V1's steps through the shared code: the
 * time is checked against the member's games, the club's tee time held and
 * confirmed in the member's name and phone, the game saved with the member
 * as its organiser, the member's followers told as when they make one
 * themselves, and the member told that a game was made for them. Each line
 * the booking's log gets, and a failed booking with no game to log it on,
 * names the admin who did it; the booking says it came from the console.
 * `onSaving` is told when the club is behind and the game is being saved.
 */
export function makeTeeTime(input: {
  adminId: string; memberId: string; form: GameForm; slot: TeeSlot | null; allowNoSlot: boolean; resume?: Resume | null; onSaving?: () => void;
}): Promise<Made> {
  // Until it ends, closing the console asks first: a tee time held or booked at the club with no game saved for it is lost to everyone.
  return untilStored(() => makeIt(input));
}

async function makeIt({ adminId, memberId, form, slot, allowNoSlot, resume = null, onSaving }: Parameters<typeof makeTeeTime>[0]): Promise<Made> {
  const [me, admin] = await Promise.all([memberNow(memberId), memberNow(adminId)]);
  const by = (entry: object) => ({ ...entry, by: adminId });
  try {
    const made = await createGame({
      io: {
        loadGames: async () => gamesOf((await get(ref(db, 'games'))).val()),
        createHold: (slotId, players, holes) => within(BOOKING_WAIT_MS, createHold(slotId, players, holes)),
        confirmBooking: (holdId, customer, players) => within(BOOKING_WAIT_MS, confirmBooking(holdId, customer, players)),
        logAttempt: entry => pushTo(ref(db, 'bookingAttempts'), by(entry)),
        saveGame: (game) => {
          onSaving?.();
          return saveGame(game.booking ? { ...game, booking: { ...game.booking, source: 'console' } } : game);
        },
        appendLog: (gameId, entry) => pushTo(ref(db, `games/${gameId}/bookingLog`), by(entry)),
        followerIds: loadFollowerIds,
        sendNotice,
      },
      me,
      form,
      slot,
      slotEverPicked: !!slot,
      allowNoSlot,
      resume,
    });
    if (!made.ok) return made;
    const g = made.game as Record<string, any>;
    const told = await sendNotice(memberId, {
      type: 'new_game', gameId: g.id, from: storedUsername(admin), gameDate: g.date, gameTime: g.time, gameLocation: g.location,
    }).then(() => true, () => false);
    return told || made.noticesFailed < 0 ? made : { ...made, noticesFailed: made.noticesFailed + 1 };
  } finally {
    // Booked or refused, that tee time is not what the sheet said a moment ago.
    if (slot) forgetTeeSheets();
  }
}

/**
 * Mark a game deleted on the database's own copy. A change that went in
 * before the connection dropped is run again (src/data/transact.ts): it
 * finds its own mark and is the same delete, not somebody else's.
 * Resolves with the game as saved, or null: no such game, or one deleted by
 * somebody else.
 */
async function markDeleted(gameId: string): Promise<Record<string, any> | null> {
  const stamp = Date.now();
  const done = await change(ref(db, `games/${gameId}`), cur => markedDeleted(cur, stamp));
  return done.stored ? gameAt(gameId, done.value) : null;
}

const deleteIo = (adminId: string) => ({
  loadGame: async (gameId: string) => {
    const g = gameAt(gameId, (await get(ref(db, `games/${gameId}`))).val());
    return g && g.status !== 'deleted' ? g : null;
  },
  cancelBooking: (gameId: string) => within(BOOKING_WAIT_MS, cancelBooking(gameId)),
  markBookingCancelled: (gameId: string) => untilStored(() => update(ref(db, `games/${gameId}`), { bookingCancelled: true })),
  saveBookingState: (gameId: string, partial: Record<string, unknown>) =>
    untilStored(() => update(ref(db, `games/${gameId}/booking`), { ...partial, updatedAt: Date.now() })),
  appendLog: (gameId: string, entry: object) => pushTo(ref(db, `games/${gameId}/bookingLog`), { ...entry, by: adminId }),
  markDeleted,
  sendNotice,
});

type DeleteInput = Parameters<typeof deleteGame>[0];
export type Cancelled = Awaited<ReturnType<typeof deleteGame>>;

/**
 * Cancel a tee time as an admin, by V1's steps (handleDelete): the club's
 * booking is cancelled, the game is marked deleted, and everyone in it is
 * told — the organiser too. A booking the club could not be got to cancel
 * does not keep the game: `cancel` is 'failed' then, and the page lists it
 * as a tee time the club still holds.
 */
export function cancelTeeTime({ adminId, game, resume = null, onStep }: {
  adminId: string; game: Record<string, any>; resume?: DeleteInput['resume']; onStep?: DeleteInput['onStep'];
}): Promise<Cancelled> {
  return untilStored(async () => {
    const admin = await memberNow(adminId);
    try {
      return await deleteGame({ io: deleteIo(adminId), me: admin, game, resume, onStep });
    } finally {
      forgetTeeSheets();
    }
  });
}

/** Ask the club once more to cancel the tee time of a game deleted already. */
export function retryClubCancel({ adminId, game }: { adminId: string; game: Record<string, any> }) {
  return untilStored(async () => {
    const admin = await memberNow(adminId);
    try {
      return await retryCancel({ io: deleteIo(adminId), me: admin, game });
    } finally {
      forgetTeeSheets();
    }
  });
}
