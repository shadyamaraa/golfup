// Where the phone is, for the home's weather (the owner's word of
// 2026-12-21: the weather of the place the member is at). The phone is asked
// for leave once — the first time the home is opened after this — and never
// pressed again: a member who says no, or says nothing, keeps the weather of
// their next game's course, as before. A place is read coarsely (the weather
// needs no more than the town) and kept for half an hour.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

export type Here = { lat: number; lon: number; town: string | null };

const KEEP_MS = 30 * 60 * 1000;
const WAIT_MS = 8000;
/** How long the home waits on the member's answer to the phone's question before it shows the course's weather. */
const ANSWER_MS = 15000;
const ASKED = 'ubgolf_where_asked';

let kept: { at: number; here: Here } | null = null;
let asking: Promise<Here | null> | null = null;

/** What `p` gives, or null after `ms`: a phone that cannot say where it is does not hold the home. */
function within<V>(p: Promise<V>, ms: number): Promise<V | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    p.then((v) => { clearTimeout(timer); resolve(v); }, () => { clearTimeout(timer); resolve(null); });
  });
}

async function allowed(): Promise<boolean> {
  const now = await Location.getForegroundPermissionsAsync();
  if (now.granted) return true;
  if (!now.canAskAgain) return false;
  // Asked once, on this phone: an answer of no is not asked again.
  if ((await AsyncStorage.getItem(ASKED).catch(() => null)) === '1') return false;
  await AsyncStorage.setItem(ASKED, '1').catch(() => { /* asked all the same */ });
  return (await Location.requestForegroundPermissionsAsync()).granted;
}

async function look(): Promise<Here | null> {
  if (!(await within(allowed(), ANSWER_MS))) return null;
  const pos = (await within(Location.getLastKnownPositionAsync({ maxAge: KEEP_MS }), WAIT_MS))
    ?? (await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }), WAIT_MS));
  const lat = pos?.coords?.latitude, lon = pos?.coords?.longitude;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  // The town, as the phone names it; none where it cannot (a browser, no network).
  const found = await within(Location.reverseGeocodeAsync({ latitude: lat, longitude: lon }), WAIT_MS);
  const a = found?.[0];
  const town = [a?.city, a?.district, a?.subregion, a?.region].find(s => typeof s === 'string' && s.trim() !== '')?.trim() ?? null;
  return { lat, lon, town };
}

/** Where the phone is, or null: no leave, or it cannot say. Never throws. */
export function whereAmI(now = Date.now()): Promise<Here | null> {
  if (kept && now - kept.at < KEEP_MS) return Promise.resolve(kept.here);
  if (asking) return asking;
  asking = look()
    .catch(() => null)
    .then((here) => { if (here) kept = { at: now, here }; return here; })
    .finally(() => { asking = null; });
  return asking;
}
