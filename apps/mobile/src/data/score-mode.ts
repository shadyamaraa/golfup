// That a member was asked, when score entry first opened on a game (step 92),
// whose score they enter: their own alone, or every player's — and what they
// answered. Kept on this phone, a game at a time, so the question is put once.
// What they chose is on the game itself (games/{id}/ownScore, the lock on
// their row), read by everyone in it.
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ScoreMode = 'own' | 'all';

const key = (gameId: string) => `ubgolf_score_mode_${gameId}`;

/** What this phone kept for the game, null for nothing yet, or where the phone cannot say. */
export async function loadScoreMode(gameId: string): Promise<ScoreMode | null> {
  try {
    const v = await AsyncStorage.getItem(key(gameId));
    return v === 'own' || v === 'all' ? v : null;
  } catch {
    return null;
  }
}

/** Kept where the phone can; the choice holds for this visit either way. */
export function saveScoreMode(gameId: string, mode: ScoreMode): Promise<void> {
  return AsyncStorage.setItem(key(gameId), mode).catch(() => {});
}
