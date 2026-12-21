// The forecast for a course, from Open-Meteo (https://open-meteo.com), kept
// the way V1 keeps it (src/weather.js): one request per course per hour, the
// answer kept on the phone; when the network fails, an answer up to six hours
// old is used. Every failure is `null`: the screen then shows no weather, and
// a member never sees an error for it.
//
// Open-Meteo's free service is for non-commercial use and its data is CC BY
// 4.0, so the screen names it as the source. If the club takes a paid plan,
// the address and the key change in packages/core/src/weather.js
// (forecastUrl) and nowhere else.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { forecastUrl, geoForLocation } from '@ubgolf/core/weather';

/** The part of Open-Meteo's answer the app reads. */
export type Forecast = {
  /** What the clock the hours are written on is ahead of UTC by, in seconds: the home reads «now» off it. */
  utc_offset_seconds?: number;
  hourly?: {
    time?: string[];
    temperature_2m?: (number | null)[];
    apparent_temperature?: (number | null)[];
    precipitation_probability?: (number | null)[];
    wind_speed_10m?: (number | null)[];
    weather_code?: (number | null)[];
  };
  daily?: {
    time?: string[];
    weather_code?: (number | null)[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    precipitation_probability_max?: (number | null)[];
  };
};

const TTL_MS = 60 * 60 * 1000;        // fresh for an hour
const STALE_MS = 6 * 60 * 60 * 1000;  // still usable when the network fails
const FETCH_TIMEOUT_MS = 6000;

type Kept = { at: number; data: Forecast };
const mem = new Map<string, Kept>();
const asking = new Map<string, Promise<Forecast | null>>();

async function stored(key: string): Promise<Kept | null> {
  try {
    const kept = JSON.parse((await AsyncStorage.getItem(key)) || 'null') as Kept | null;
    return kept && kept.data && typeof kept.at === 'number' ? kept : null;
  } catch {
    return null;
  }
}

async function ask(url: string, key: string, now: number): Promise<Forecast | null> {
  const old = await stored(key);
  if (old && now - old.at < TTL_MS) { mem.set(key, old); return old.data; }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`weather http ${res.status}`);
    const kept: Kept = { at: now, data: (await res.json()) as Forecast };
    mem.set(key, kept);
    AsyncStorage.setItem(key, JSON.stringify(kept)).catch(() => { /* no room: this session still has it */ });
    return kept.data;
  } catch {
    if (old && now - old.at < STALE_MS) { mem.set(key, old); return old.data; }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The forecast for a game's course, or `null` when it cannot be had. */
export function getForecast(location: string | undefined, now = Date.now()): Promise<Forecast | null> {
  const { lat, lon } = geoForLocation(location);
  return forecastFor(`ubgolf_wx_${lat}_${lon}`, forecastUrl(location), now);
}

/**
 * The forecast where the phone is (the home's weather), or `null`. The
 * request is the courses' own, at this place, its hours on the place's own
 * clock (the answer says how far that is ahead of UTC). Kept by the place to
 * about a kilometre, so a member walking about asks again only by the hour.
 */
export function getForecastAt(lat: number, lon: number, now = Date.now()): Promise<Forecast | null> {
  const at = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
  const url = new URL(forecastUrl());
  url.searchParams.set('latitude', at(lat));
  url.searchParams.set('longitude', at(lon));
  url.searchParams.set('timezone', 'auto');
  return forecastFor(`ubgolf_wx_here_${at(lat)}_${at(lon)}`, url.toString(), now);
}

function forecastFor(key: string, url: string, now: number): Promise<Forecast | null> {
  const hit = mem.get(key);
  if (hit && now - hit.at < TTL_MS) return Promise.resolve(hit.data);
  // Two screens asking at once share one request.
  const running = asking.get(key);
  if (running) return running;
  const p = ask(url, key, now).finally(() => asking.delete(key));
  asking.set(key, p);
  return p;
}
