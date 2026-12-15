// The mark a phone keeps once its member has gone on from the welcome (21b),
// so that the welcome is shown once. V1 keeps a mark of its own in the
// browser; the two do not know of each other.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'ubgolf_welcomed';

/** What this phone kept under the mark, null for nothing. Rejects where the phone cannot say. */
export function loadWelcomeMark(): Promise<string | null> {
  return AsyncStorage.getItem(KEY);
}

/** Rejects where the phone cannot keep it. */
export function saveWelcomeMark(): Promise<void> {
  return AsyncStorage.setItem(KEY, '1');
}
