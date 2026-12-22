// The organiser's hand on a game's players, in words (04): why a change they
// asked for did not happen, and what is said before a player is removed —
// worked out from the data alone so it can be tested without a phone. The
// changes themselves are @ubgolf/core/game-manage, bound to the database in
// data/roster.ts; who may make them is on the page's model (game-model.ts).
import { refusalText, type Refusal } from './join-model.ts';
import type { T } from './list-model.ts';

/** Why an add, a removal or an invitation did not happen, as the data layer says it (data/roster.ts). */
export type ManageRefusal = {
  why: Refusal['why'] | 'denied' | 'closed' | 'full' | 'same' | 'fixed' | 'most' | 'least' | 'taken'
    | 'booking' | 'moved' | 'nobody' | 'noBooking' | 'course';
  game?: { time?: unknown };
  /** A tee time booked for nobody ('moved'): its code, for the clubhouse. */
  bookingCode?: string;
};

/**
 * A refusal in the organiser's words; `name` is the member it was about.
 * null: nothing to say — the player was out of the game already, which is
 * what was asked for.
 */
export function manageRefusalText(what: 'add' | 'remove' | 'invite' | 'move' | 'flights', out: ManageRefusal, t: T, name = ''): string | null {
  switch (out.why) {
    // Moved where they already sit — by another hand a moment ago: what was asked for.
    case 'same': return null;
    case 'fixed': return t('flightsFixed');
    case 'most': return t('flightsMost');
    case 'least': return null;
    case 'taken': return t('flightNotEmpty');
    case 'denied': return t('manageDenied');
    case 'closed': return t('manageClosed');
    case 'full': return t('flightFull');
    case 'conflict': return t('addConflict', { name, time: String(out.game?.time || '') });
    // In the game already — by their own join a moment ago, as a rule — but not where the organiser meant to put them.
    case 'in': return what === 'add' ? t('addAlreadyIn', { name }) : null;
    case 'out': return null;
    // A flight on a tee time of its own (@ubgolf/core/game-manage, addBookedFlight).
    case 'booking': return t('flightBookFailed');
    case 'moved': return t('flightUnused', { code: out.bookingCode || '—' });
    case 'nobody': return t('flightNobody');
    case 'noBooking': return t('flightNoBooking');
    case 'course': return null;
    default: return refusalText(out as Refusal, t);   // locked, gone, offline, busy: the words a member is given
  }
}

/**
 * What is said before a player is removed: what they give up, who takes the
 * seat, and that nobody tells them — V1 sends no notice of it, and neither
 * does the app, so the organiser is the one to.
 */
export function removeAskText(ask: { name: string; from: 'seat' | 'waiting'; next: boolean }, booked: boolean, t: T): string {
  return [
    t(ask.from === 'waiting' ? 'removeAskWaiting' : booked ? 'removeAskBooked' : 'removeAskSeat', { name: ask.name }),
    ask.next ? t('removeAskNext') : null,
    t('removeNotTold'),
  ].filter(Boolean).join(' ');
}
