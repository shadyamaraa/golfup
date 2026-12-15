// What the phone keeps of what was last copied: the app puts a line of text
// there — an account number, an IBAN — and never reads it.
import { setStringAsync } from 'expo-clipboard';

/**
 * Copy `text`. Whether it was taken: a phone always takes it; a browser may
 * not (a page that is not looked at, a browser that will not let a page
 * copy), and then the answer is false. Never a refusal to catch.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    return (await setStringAsync(text)) !== false;
  } catch {
    return false;
  }
}
