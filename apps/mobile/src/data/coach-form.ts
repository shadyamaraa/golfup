// What a phone keeps of the day its coach last opened times on (16d · Цаг
// нээх): the hours, how long a lesson is, the rest between two and lunch —
// so that the step opens the next time on the same day's shape, and a coach
// who opens the same hours week after week does not fill them in again.
// One for the phone, as V1 keeps one for the browser; the two do not know
// of each other.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { within } from './within';

const KEY = 'ubgolf_coach_day';

// How long the phone is waited on before the step opens without what it kept.
const KEPT_WAIT_MS = 2000;

/**
 * What this phone kept, as it was kept: whoever asks reads it soundly
 * (open-times-model.ts: startForm). null for nothing kept, and for what
 * cannot be read or does not answer — the step then opens on the day every
 * form starts from. It never rejects.
 */
export async function loadDayShape(): Promise<unknown> {
  try {
    const kept = await within(KEPT_WAIT_MS, AsyncStorage.getItem(KEY));
    return kept === null ? null : (JSON.parse(kept) as unknown);
  } catch {
    return null;
  }
}

/**
 * Keep a day's shape. A phone that cannot keep it opens the step the next
 * time as it did the first: nothing else hangs on it, so this never
 * rejects.
 */
export async function saveDayShape(shape: object): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(shape));
  } catch {
    // Not kept.
  }
}
