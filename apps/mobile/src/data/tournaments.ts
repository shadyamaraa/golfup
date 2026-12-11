// Tournaments, read live from tournaments/ the way V1's home, V1's own list
// and V1's page of one tournament read them (store.onTournamentsChanged,
// onTournamentChanged). The one thing written here is a member's own wish to
// be told of a tournament's news (tnSubs/, as store.setTnSubscribed writes
// it) — and that is real: the app has no test database, and the server
// sends its notices to whoever is listed there.
//
// The database hands the place over whole: every tournament there has ever
// been, each with its cards, its draw and its pictures (a logo, a cover, the
// sponsors' marks are kept in the record itself). There is no lighter place
// to ask — a list of names and dates kept beside it would be the server's to
// keep. So the app asks once, the first time a screen wants the list, and
// then goes on being told of changes for as long as it runs: letting go and
// asking again would bring the pictures down each time. And what it is told
// is turned into a list only while a screen is watching, so a stroke entered
// in a tournament costs a phone nothing while nobody looks at the list.
//
// Nothing a screen is handed is the record as the database holds it. Every
// tournament is read through @ubgolf/core/tournament-record on its way in
// (tournament-read.ts): a copy in which each place the rules read holds the
// kind of thing it should, or is not there. So a record mended by hand
// cannot stop a page, and the rules after this file need not ask what they
// were given.
import { onValue, ref, remove, set, type DataSnapshot } from 'firebase/database';
import { connectedWithin } from './connection';
import { db } from './firebase';
import { tournamentOf, tournamentsOf } from './tournament-read';
import { within } from './within';

/** A tournament as the screens are handed it: the database's record, read soundly. What the list reads is named; the rest is there all the same. */
export type Tournament = {
  id: string;
  name?: string;
  format?: string;                 // stroke, scramble, fourball, foursome, match, ryder
  status?: string;                 // 'live', 'final' or 'upcoming' when an admin pinned it
  startDate?: string;              // 'YYYY-MM-DD'
  endDate?: string;
  venue?: string;
  course?: string;                 // 'sky', 'chinggis', or '' for a course with no card
  rounds?: number | string;
  currentRound?: number | string;
  registerOpen?: boolean;
  spScoring?: string;              // 'stableford' ranks points
  spDivisions?: string;            // 'gender' ranks men and women apart
  entries?: unknown[];             // a record from before scores were kept in the app: its saved lines
  sp?: { players?: Record<string, unknown>; scores?: Record<string, unknown>; groups?: Record<string, unknown> };
  mp?: {
    teams?: Record<string, unknown>; roster?: Record<string, unknown>;
    sessions?: Record<string, unknown>; matches?: Record<string, unknown>;
  };
  [k: string]: unknown;
};

let told: DataSnapshot | null = null;      // the place as the database last told it
let listed: DataSnapshot | null = null;    // the telling `list` was made from
let list: Tournament[] = [];
let listening = false;
const watchers = new Set<() => void>();

function listen() {
  if (listening) return;
  listening = true;
  onValue(
    ref(db, 'tournaments'),
    (snap) => { told = snap; for (const tell of [...watchers]) tell(); },
    // The database let go (it does not for a place anyone may read): the next watcher asks again.
    () => { listening = false; },
  );
}

// The list of what was last told, made once for each telling.
function current(): Tournament[] | null {
  if (!told) return null;
  if (listed !== told) {
    list = tournamentsOf(told.val());
    listed = told;
  }
  return list;
}

/**
 * The tournaments, for as long as a screen watches: `cb` is handed the list
 * at once when the app already has it, and again each time the database
 * tells of a change. Returns the way to stop watching — which stops the
 * list being made, not the app being told.
 */
export function watchTournaments(cb: (tournaments: Tournament[]) => void): () => void {
  const tell = () => { const now = current(); if (now) cb(now); };
  watchers.add(tell);
  listen();
  tell();
  return () => { watchers.delete(tell); };
}

/**
 * Whether the app has the list already — a screen that could do with it, and
 * can do without, shows it then, and otherwise waits to be asked: the list
 * is every tournament there has ever been, with their pictures.
 */
export const tournamentsHeld = (): boolean => told !== null;

/**
 * One tournament, live (V1: store.onTournamentChanged). `null`: there is
 * none under this id, or it was deleted. The record is known by the key it
 * is kept under, whatever it says of itself.
 *
 * Asked for on its own, so a page opened from a notice brings down one
 * tournament and not the club's every one; where the list is already
 * listened to, the database's client answers from what it holds.
 *
 * `id` must be a key and nothing more (tournaments-model.ts: tournamentId):
 * a slash in it would address a place inside another record.
 */
export function watchTournament(id: string, cb: (tournament: Tournament | null) => void): () => void {
  return onValue(ref(db, `tournaments/${id}`), snap => cb(tournamentOf(id, snap.val())));
}

/** Whether a member has asked to be told of a tournament's news, live (V1 reads it once: store.isTnSubscribed). */
export function watchSubscribed(tournamentId: string, memberId: string, cb: (subscribed: boolean) => void): () => void {
  return onValue(ref(db, `tnSubs/${tournamentId}/${memberId}`), snap => cb(snap.exists()));
}

/** Waiting this long for the database to take a wish, the screen says the network is slow. */
export const SUBSCRIBE_WAIT_MS = 10_000;

/**
 * What became of a wish: written; not tried, with no connection; not
 * answered yet (it is still on its way, for as long as the app stays open);
 * or refused by the database.
 */
export type SubscribeAnswer = 'done' | 'offline' | 'slow' | 'refused';

/**
 * Ask to be told of a tournament's news, or to be told no more (V1:
 * store.setTnSubscribed — the same record at the same place). The server
 * reads who is listed when a round's draw is published, and sends each a
 * notice.
 *
 * With no connection nothing is written: the database's client would show
 * the wish as kept and send it only if the app were still open when the
 * connection came back.
 *
 * `onLate`: a wish answered 'slow' is still on its way, and this is told
 * what became of it when the database says — if it ever does.
 */
export async function setSubscribed(
  tournamentId: string, memberId: string, on: boolean, onLate?: (answer: 'done' | 'refused') => void,
): Promise<SubscribeAnswer> {
  if (!(await connectedWithin())) return 'offline';
  const place = ref(db, `tnSubs/${tournamentId}/${memberId}`);
  const write = on ? set(place, { at: Date.now() }) : remove(place);
  try {
    await within(SUBSCRIBE_WAIT_MS, write);
    return 'done';
  } catch (err) {
    if (!(err instanceof Error && err.message === 'timeout')) return 'refused';
    write.then(() => onLate?.('done'), () => onLate?.('refused'));
    return 'slow';
  }
}
