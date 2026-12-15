// The language the member chose, kept on the phone (Account → «Хэл»), so the
// app opens in it the next time. V1 keeps its own choice in the browser; the
// two do not know of each other.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isLang, type Lang } from '../i18n';

const KEY = 'ubgolf_lang';

/** What was chosen on this phone, or null: nothing chosen yet, or it cannot be read. */
export async function loadLang(): Promise<Lang | null> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

export function saveLang(lang: Lang): Promise<void> {
  return AsyncStorage.setItem(KEY, lang);
}
