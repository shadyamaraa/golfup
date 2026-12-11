// Pages V2 has not rebuilt yet open in V1 (plan: «Зөөж амжаагүй хуудас
// V1-ээр нээгдэнэ»), so the first release has no missing feature.
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

export const V1_URL = 'https://ubgolf.club';

export function openV1(hashPath = '/') {
  return WebBrowser.openBrowserAsync(`${V1_URL}/#${hashPath}`);
}

/**
 * A page of V1 where the member changes something of theirs (the form for
 * their own details), over the app. Resolves true where the phone tells
 * when the page was closed again — the screen behind it then reads again
 * what may have changed — and false where it tells only that the page
 * opened: there the screen reads again when the app comes back in front.
 */
export async function openV1Form(hashPath: string): Promise<boolean> {
  const result = await openV1(hashPath);
  return result.type !== WebBrowser.WebBrowserResultType.OPENED;
}

/** A page that is not ours (a data source's own site), in the in-app browser. */
export function openWeb(url: string) {
  return WebBrowser.openBrowserAsync(url);
}

/**
 * A page of V1 in the phone's own browser, and not the one inside the app:
 * for the admin console, where an admin works for a while, across tabs, and
 * is already signed in if they have used it there before (the in-app
 * browser may not share that sign-in). Rejects when the phone has no
 * browser to open it with.
 */
export function openV1Outside(hashPath = '/') {
  return Linking.openURL(`${V1_URL}/#${hashPath}`);
}

/**
 * The phone's own dialler with a number in it, for the member to press
 * «call» themselves: the app calls nobody. `number` is figures with a plus
 * before them where one is written, and nothing else (coaching-model.ts:
 * phoneOf). Rejects when the phone has nothing to call with.
 */
export function openDialler(number: string) {
  return Linking.openURL(`tel:${number}`);
}
