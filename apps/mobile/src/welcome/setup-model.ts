// The first-run setup (step 68): the welcome (21b) grown into three steps —
// what the app is for, the language, the member's country — the owner's ask
// of 2026-12-20 ("ehnii accountd newterhed setup tutorial").
//
// The language is the phone's own (as the Account screen keeps it). The
// country is the member's: «Эхлэх» on the last step writes it to their
// record, users/{id}/country — a REAL write, the same one «Хадгалах» of the
// settings form makes for that field (data/settings.ts: writeOwnHalves).
// «Алгасах» writes nothing. A write that fails or does not come back in
// time is said, and the member goes on all the same: the country can be set
// in «Тохиргоо» later; the setup holds nobody up.
//
// Pure but for `io`: nothing here reads a clock, a phone or the database.
import { isCountry } from '@ubgolf/core/countries';
import { isAddress } from '@ubgolf/core/member-coaching';

export const SETUP_STEPS = ['points', 'language', 'country'] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** How long the country's write is waited for before the member is told and let go on. */
export const SAVE_WITHIN_MS = 15 * 1000;

/** The step after `step`, or null after the last. */
export const nextStep = (step: SetupStep): SetupStep | null => SETUP_STEPS[SETUP_STEPS.indexOf(step) + 1] ?? null;

/** The step before `step`, or null on the first. */
export const stepBefore = (step: SetupStep): SetupStep | null => (SETUP_STEPS.indexOf(step) > 0 ? SETUP_STEPS[SETUP_STEPS.indexOf(step) - 1] : null);

/** The write that keeps a member's country, or null where there is no member or no country to keep. */
export function countryWrite(memberId: unknown, code: unknown): Record<string, string> | null {
  if (typeof memberId !== 'string' || !isAddress(memberId) || !isCountry(code)) return null;
  return { [`users/${memberId}/country`]: code as string };
}

export type SetupIo = {
  write: (memberId: string, writes: Record<string, unknown>) => Promise<unknown>;
  within: <T>(ms: number, promise: Promise<T>) => Promise<T>;
};

/**
 * Keeps the member's country: 'saved', 'failed' (refused, or no answer in
 * SAVE_WITHIN_MS), or 'none' where there was nothing to write.
 */
export async function saveCountry(io: SetupIo, memberId: unknown, code: unknown): Promise<'saved' | 'failed' | 'none'> {
  const writes = countryWrite(memberId, code);
  if (!writes) return 'none';
  try {
    await io.within(SAVE_WITHIN_MS, io.write(memberId as string, writes));
    return 'saved';
  } catch {
    return 'failed';
  }
}
