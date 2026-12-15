// What the database tells of games/, turned into what the screens are
// handed. Apart from the database itself, so that it can be tried without
// one (test/game-read.test.ts) — games.ts does the listening.
import { soundGame } from '@ubgolf/core/game-record';
import type { Game } from './games.ts';

/**
 * One game, read soundly and known by the key it is kept under — the
 * address its page is asked for by, whatever the record says of itself.
 *
 * null for what is no game: a record that says no id of its own (what is
 * left of one when a late stroke is written after it was taken out), a
 * deleted one (V1: deleted games are not shown), and anything kept under a
 * name every object answers to, which is nobody's key.
 */
export function gameOf(key: string, record: unknown): Game | null {
  if (key === '' || key in Object.prototype) return null;
  const game = soundGame(record) as Game | null;
  return game && game.id && game.status !== 'deleted' ? { ...game, id: key } : null;
}

/** The games in what the database told of the place: each entry of it that is one. */
export function gamesOf(data: unknown): Game[] {
  const out: Game[] = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) return out;
  for (const [key, record] of Object.entries(data)) {
    const game = gameOf(key, record);
    if (game) out.push(game);
  }
  return out;
}
