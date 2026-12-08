// What the database tells of tournaments/, turned into what the screens are
// handed. Apart from the database itself, so that it can be tried without
// one (test/tournament-read.test.ts) — tournaments.ts does the listening.
import { soundTournament } from '@ubgolf/core/tournament-record';
import type { Tournament } from './tournaments.ts';

/**
 * One tournament, read soundly and known by the key it is kept under — the
 * address its page is asked for by, whatever the record says of itself.
 *
 * null for what is no tournament: a record that says no id of its own (what
 * is left of one when a late stroke is written after it was deleted), a
 * deleted one (V1: the same two), and anything kept under a name every
 * object answers to, which is nobody's key.
 */
export function tournamentOf(key: string, record: unknown): Tournament | null {
  if (key === '' || key in Object.prototype) return null;
  const tn = soundTournament(record) as Tournament | null;
  return tn && tn.id && tn.status !== 'deleted' ? { ...tn, id: key } : null;
}

/** The tournaments in what the database told of the place: each entry of it that is one. */
export function tournamentsOf(data: unknown): Tournament[] {
  const out: Tournament[] = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) return out;
  for (const [key, record] of Object.entries(data)) {
    const tn = tournamentOf(key, record);
    if (tn) out.push(tn);
  }
  return out;
}
