// Pages V2 has not rebuilt yet open in V1 (plan: «Зөөж амжаагүй хуудас
// V1-ээр нээгдэнэ»), so the first release has no missing feature.
import * as WebBrowser from 'expo-web-browser';

export const V1_URL = 'https://ubgolf.club';

export function openV1(hashPath = '/') {
  return WebBrowser.openBrowserAsync(`${V1_URL}/#${hashPath}`);
}

/** A page that is not ours (a data source's own site), in the in-app browser. */
export function openWeb(url: string) {
  return WebBrowser.openBrowserAsync(url);
}
