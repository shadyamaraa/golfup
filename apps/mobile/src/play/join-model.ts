// What the step before joining a booked tee time shows (04b · Нэгдэх ба
// төлбөр), and the words for a join or a leave that was refused — worked out
// from the data alone so it can be tested without a phone.
//
// The step is V1's (src/app.js, renderJoinPay): the game, what one seat on
// its tee time costs as the club says it now, and how the seat is paid.
// Nothing is written until the member presses «Нэгдэх».
import { hasLiveBooking } from '@ubgolf/core/game-join';
import { FORMAT_LABEL_KEY, gameFormat } from '@ubgolf/core/game-formats';
import { gameSeats } from '@ubgolf/core/game-list';
import { hasFreeSeat, rosterLocked, rosterOf } from '@ubgolf/core/game-roster';
import { isPlayerInGame } from '@ubgolf/core/game-time';
import type { Game, Player } from '../data/games.ts';
import type { Key } from '../i18n/index.ts';
import { holesLabel } from './game-model.ts';
import type { T } from './list-model.ts';
import { initials, shortName, type Named } from './names.ts';

/** What the club says a booking costs (data/booking.ts, loadSeatPrice). */
type Price = { unit: number | null; memberUnit: number | null; total: number | null };

/**
 * The seat's price, as far as it is known:
 *   'asking'   the club has not answered yet
 *   'unknown'  it could not be asked, or it named no price
 *   'seat'     one seat — and a club member's seat, when that costs something else
 *   'total'    a booking from the flat-price days: its total stands alone
 */
export type Fee =
  | { state: 'asking' }
  | { state: 'unknown' }
  | { state: 'seat'; unit: number; memberUnit: number | null }
  | { state: 'total'; total: number };

/**
 * @param price what loadSeatPrice answered: a price, `null` for an answer that
 *   names none, 'failed' when the club could not be asked, and `undefined`
 *   while it is being asked.
 */
export function feeOf(price: Price | null | undefined | 'failed'): Fee {
  if (price === undefined) return { state: 'asking' };
  if (!price || price === 'failed') return { state: 'unknown' };
  if (price.unit) return { state: 'seat', unit: price.unit, memberUnit: price.memberUnit && price.memberUnit !== price.unit ? price.memberUnit : null };
  if (price.total) return { state: 'total', total: price.total };
  return { state: 'unknown' };
}

/** How many of the seated players get a square of their own on the step's summary. */
export const SUMMARY_SQUARES = 4;

export type JoinPage = {
  date?: string;
  time: string;
  place: string;
  /** «18 нүх · Stroke play · Д. Энхбат» */
  facts: string;
  /** The seated players' initials, the first few (SUMMARY_SQUARES). */
  squares: { id: string; initials: string }[];
  /** «3/4» */
  seats: string;
  /**
   *   'open'    the member may join
   *   'joined'  they are in the game already: there is nothing to ask here
   *   'locked'  it teed off more than an hour ago
   */
  state: 'open' | 'joined' | 'locked';
  /** Where joining would put them now. */
  to: 'seat' | 'waiting';
  /** A tee time is booked that the club still holds: the seat's price and how it is paid are shown. */
  booked: boolean;
};

export function joinPage(game: Game, { viewer, members = {}, now = Date.now(), t }: {
  viewer: { id: string }; members?: Record<string, Named>; now?: number; t: T;
}): JoinPage {
  const seated = rosterOf(game).groups.flat() as Player[];
  const seats = gameSeats(game);
  const organiser = shortName(members[String(game.createdBy || '')], String(game.creatorName || '—'));
  return {
    date: game.date,
    time: String(game.time || ''),
    place: String(game.location || '—'),
    facts: [holesLabel(game, t), t(FORMAT_LABEL_KEY[gameFormat(game) as keyof typeof FORMAT_LABEL_KEY] as Key), organiser].join(' · '),
    squares: seated.slice(0, SUMMARY_SQUARES).map((p, i) => ({ id: String(p.id || `seat-${i}`), initials: initials(members[String(p.id || '')], p.name) })),
    seats: `${seats.taken}/${seats.slots}`,
    state: isPlayerInGame(game, viewer.id) ? 'joined' : rosterLocked(game, now) ? 'locked' : 'open',
    to: hasFreeSeat(game) ? 'seat' : 'waiting',
    booked: hasLiveBooking(game),
  };
}

/** Why a join or a leave did not happen, as the data layer says it (data/roster.ts). */
export type Refusal = { why: 'gone' | 'in' | 'out' | 'locked' | 'conflict' | 'offline' | 'busy'; game?: { time?: unknown } };

/**
 * A refusal in the member's words. null: nothing to say — they are already
 * where they wanted to be ('in' on joining, 'out' on leaving).
 */
export function refusalText(out: Refusal, t: T): string | null {
  switch (out.why) {
    case 'conflict': return t('joinConflict', { time: String(out.game?.time || '') });
    case 'locked': return t('rosterClosed');
    case 'gone': return t('gameNotFound');
    case 'offline': return t('offlineError');
    // Another change to this game from this phone is still on its way — the club is slow to answer, as a rule.
    case 'busy': return t('changePending');
    default: return null;
  }
}
