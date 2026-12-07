// src/weather.js
// Weather forecast via Open-Meteo (https://open-meteo.com) — no API key,
// no signup, CORS-open, free for non-commercial use. Players never see a
// permission prompt or an error: every failure path resolves to `null` so
// callers simply hide the weather UI.
//
// Caching: one fetch per course per hour, shared through localStorage +
// an in-memory map. When the network fails, cached data up to 6 hours old
// is served silently.
//
// Where a course is, what is asked for and how a forecast is read moved to
// packages/core so the V2 mobile app shares them; V1 keeps importing them
// from here. What stays is V1's own: the fetch and its cache.
import { forecastUrl, geoForLocation } from '../packages/core/src/weather.js';

export {
  COURSE_GEO, FORECAST_DAYS, WEATHER_SOURCE, WEATHER_WARN, forecastUrl, geoForLocation, inForecastRange,
  pickDay, pickHour, pickHours, weatherWarnings, wmoInfo,
} from '../packages/core/src/weather.js';

const TTL_MS = 60 * 60 * 1000; // fresh for 1 hour
const STALE_MS = 6 * 60 * 60 * 1000; // still usable while offline
const FETCH_TIMEOUT_MS = 6000;
const memCache = {};

// Resolve the current date (YYYY-MM-DD) and hour (HH) in Ulaanbaatar time,
// matching the timestamps the API returns with timezone=Asia/Ulaanbaatar.
export function ubNowParts() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ulaanbaatar',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const get = (type) => parts.find(p => p.type === type)?.value || '';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour };
}

export async function getForecast(location) {
  const { lat, lon } = geoForLocation(location);
  const key = `golfup_wx_${lat}_${lon}`;
  const now = Date.now();

  const mem = memCache[key];
  if (mem && now - mem.at < TTL_MS) return mem.data;

  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { /* ignore */ }
  if (stored && stored.data && now - stored.at < TTL_MS) {
    memCache[key] = stored;
    return stored.data;
  }

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    const res = await fetch(forecastUrl(location), { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('weather http ' + res.status);
    const data = await res.json();
    const entry = { at: now, data };
    memCache[key] = entry;
    try { localStorage.setItem(key, JSON.stringify(entry)); } catch (_) { /* quota — memory cache still works */ }
    return data;
  } catch (_) {
    if (stored && stored.data && now - stored.at < STALE_MS) {
      memCache[key] = stored;
      return stored.data;
    }
    return null;
  }
}
