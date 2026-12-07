// Making a game for real: the shared rules (@ubgolf/core/game-create, which
// hold V1's order — check the time, book the tee time, save the game, tell
// the invited and the followers) with this app's database and the club's
// booking system behind them.
import { createGame } from '@ubgolf/core/game-create';
import { confirmTeeTime, forgetTeeSheets, holdTeeTime, type TeeSlot } from './booking';
import { appendBookingLog, loadGamesOnce, logBookingAttempt, saveNewGame } from './games';
import { loadFollowerIds } from './members';
import { sendNotice } from './notifications';
import type { Member } from './session';

const io = {
  loadGames: loadGamesOnce,
  createHold: holdTeeTime,
  confirmBooking: confirmTeeTime,
  logAttempt: logBookingAttempt,
  saveGame: saveNewGame,
  appendLog: appendBookingLog,
  followerIds: loadFollowerIds,
  sendNotice,
};

type Input = Parameters<typeof createGame>[0];
export type GameForm = Input['form'];
/** What a game that could not be saved had got to; given back, it is saved again without a second booking. */
export type Resume = NonNullable<Input['resume']>;
export type Made = Awaited<ReturnType<typeof createGame>>;

/**
 * `onSaving` is told when the booking is behind and the game itself is being
 * saved, so the screen can say which of the two it is waiting on.
 */
export async function makeGame(input: {
  me: Member; form: GameForm; slot: TeeSlot | null; slotEverPicked: boolean; allowNoSlot: boolean;
  resume?: Resume | null; onSaving?: () => void;
}): Promise<Made> {
  const { onSaving, ...rest } = input;
  const saveGame: typeof saveNewGame = (game) => { onSaving?.(); return saveNewGame(game); };
  try {
    return await createGame({ io: { ...io, saveGame }, ...rest });
  } finally {
    // Booked or refused, that tee time is not what the sheet said a moment ago.
    if (input.slot) forgetTeeSheets();
  }
}
