// The map's page inside the frame (src/score/hole-map-frame), on a phone: a
// web view on the map's address. (A browser has its own file:
// hole-map-page.web.tsx.) It draws the page and nothing else; what it says
// of the page — loaded, failed, gone, another site's — and every page that
// is not to load in it go to the frame, by the rules of hole-map-model.
//
// What the web view is told, and why:
// - `originWhitelist` of every address: by itself a web view hands an address
//   that is not on its list to the phone, to open with whatever app takes it,
//   without asking. With every address on the list each one is asked of
//   `whereTo` here, and nothing leaves the app but by the frame's own rule.
// - `onOpenWindow`: a link that asks for a window of its own is reported and
//   not followed. Without it an iPhone loads such a link in the frame itself.
// - `geolocationEnabled` (Android): the map draws the player and the
//   distances from the phone's position. An iPhone asks the member by
//   itself, when the page first wants the position; on Android the app asks,
//   before the page is there (`askPosition`, below).
// - `onMessage`: the map's page has window.ReactNativeWebView.postMessage,
//   to send the shots marked on it; heard where the frame listens.
// - `onError` stops the web view's own notice, which is in English: the
//   frame says it in the member's language.
// - `dataDetectorTypes`: a figure on the map is a distance, never a number to
//   call. `textZoom`: the phone's own text size does not stretch the map's
//   panel, as it did not in the browser. `bounces`, `overScrollMode`: the
//   page does not scroll, so it does not pull away from the edges either.
import { PermissionsAndroid, Platform, StyleSheet } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { stillMap, whereTo, windowTo, type HoleMapPageProps } from './hole-map-model';

/** Whether the phone is to be asked about its position before the page is started (hole-map-model: frameStart). */
export const ASKS_POSITION_FIRST = Platform.OS === 'android';

let asking: Promise<void> | null = null;

/**
 * Android's question whether the app may have the phone's position; done once
 * it is answered, either way — and at once where it was answered before, or
 * is not asked at all (an iPhone).
 *
 * Left to itself the web view asks when the page first wants the position,
 * and for the exact position alone. Android 12 and later want the exact and
 * the approximate asked for together, and take a question asked while
 * another is up as refused — which would leave the page waiting for an
 * answer that never comes. So the app asks for both, one question at a time,
 * before there is a page; the web view then finds the answer made, and asks
 * nothing where the member allowed the exact position.
 */
export function askPosition(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  asking ??= PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  ]).then(() => {}, () => {}).finally(() => { asking = null; });
  return asking;
}

const EVERY_ADDRESS = ['*'];

export function HoleMapPage({ url, onSays, onOutside, onMessage }: HoleMapPageProps) {
  return (
    <WebView
      source={{ uri: url }}
      style={s.page}
      originWhitelist={EVERY_ADDRESS}
      onShouldStartLoadWithRequest={(request) => {
        const where = whereTo(url, request);
        if (where !== 'frame') onOutside(where, 'page', request.url);
        return where === 'frame';
      }}
      onOpenWindow={(event) => onOutside(windowTo(event.nativeEvent.targetUrl), 'window', event.nativeEvent.targetUrl)}
      // Android says «started» of every page the frame comes to hold, and both say «loaded» of the page that is in it.
      onLoadStart={(event) => { if (!stillMap(url, event.nativeEvent.url)) onSays('left'); }}
      onLoad={(event) => onSays(stillMap(url, event.nativeEvent.url) ? 'loaded' : 'left')}
      onError={(event) => { event.preventDefault(); onSays('failed'); }}
      onHttpError={() => onSays('failed')}
      onContentProcessDidTerminate={() => onSays('gone')}
      onRenderProcessGone={() => onSays('gone')}
      // Only a page of the map's own site is heard: one it was sent on to is not.
      onMessage={(event: WebViewMessageEvent): void => { if (onMessage && stillMap(url, event.nativeEvent.url)) onMessage(event.nativeEvent.data); }}
      geolocationEnabled
      dataDetectorTypes="none"
      textZoom={100}
      bounces={false}
      overScrollMode="never"
    />
  );
}

const s = StyleSheet.create({
  page: { flex: 1 },
});
