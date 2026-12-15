// A game's weather, read out of an Open-Meteo forecast (https://open-meteo.com):
// where a course is, what to ask for, which hour and day to take, and what
// counts as a warning. Moved out of src/weather.js and src/app.js so the V2
// mobile app reads a forecast the way V1 does.
//
// Nothing here fetches or stores: each app keeps its own copy of the answer
// (V1 in localStorage, V2 on the phone).

import { gameStartMs } from './game-time.js';

// Course coordinates. Sky Resort is exact (from Google Maps); Chinggis Khaan
// is still approximate — swap in the exact value when available (a few km of
// drift barely changes the forecast).
const UB_FALLBACK = { lat: 47.9188, lon: 106.9176 }; // Ulaanbaatar centre
export const COURSE_GEO = {
  'Sky Resort Golf Club': { lat: 47.880971, lon: 107.042176 },
  'Chinggis Khaan Golf Course': { lat: 47.8, lon: 107.2 }, // approximate
  // Johor, Malaysia — the same clock as Ulaanbaatar (UTC+8), so the hours read true.
  'Horizon Hills Golf & Country Club': { lat: 1.446878, lon: 103.639594 },
  // Forest City Golf Resort, Johor: both courses share the resort's place (approximate).
  'Forest City Classic Golf Course': { lat: 1.39, lon: 103.56 },
  'Forest City Legacy Golf Course': { lat: 1.39, lon: 103.56 },
};

// Open-Meteo serves hourly + daily data up to 16 days out; games further
// away show no weather at all rather than an unreliable guess.
export const FORECAST_DAYS = 16;

// The data is CC BY 4.0: wherever it is shown, its source is named beside it,
// with this link (https://open-meteo.com/en/licence).
export const WEATHER_SOURCE = { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' };

/** @param {string} [location] a game's course, by name */
export function geoForLocation(location) {
  return COURSE_GEO[location] || UB_FALLBACK;
}

/**
 * The request both apps make. Times come back on Ulaanbaatar's clock, which
 * is the clock a game's date and tee time are written in.
 * @param {string} [location]
 */
export function forecastUrl(location) {
  const { lat, lon } = geoForLocation(location);
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`
    + '&hourly=temperature_2m,apparent_temperature,precipitation_probability,wind_speed_10m,weather_code'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    + `&timezone=Asia%2FUlaanbaatar&forecast_days=${FORECAST_DAYS}`;
}

/**
 * Does a game get a weather block at all? Not without a date and a tee time,
 * not once the tee time has passed, and not further out than the forecast
 * reaches.
 * @param {{ date?: string, time?: string } | null | undefined} game
 * @param {number} [now]
 */
export function inForecastRange(game, now = Date.now()) {
  if (!game?.date || !game?.time) return false;
  const ms = gameStartMs(game);
  if (isNaN(ms) || ms < now) return false;
  return ms - now <= FORECAST_DAYS * 24 * 60 * 60 * 1000;
}

// Where a game's tee-time hour sits in the hourly list, or -1.
function hourIndex(data, dateStr, timeStr) {
  const times = data?.hourly?.time;
  if (!times || !dateStr) return -1;
  const hh = String(parseInt((timeStr || '12:00').split(':')[0], 10) || 0).padStart(2, '0');
  return times.indexOf(`${dateStr}T${hh}:00`);
}

function hourAt(h, idx) {
  return {
    temp: Math.round(h.temperature_2m?.[idx] ?? 0),
    feels: Math.round(h.apparent_temperature?.[idx] ?? h.temperature_2m?.[idx] ?? 0),
    rainPct: h.precipitation_probability?.[idx] ?? null,
    windMs: Math.round((h.wind_speed_10m?.[idx] ?? 0) / 3.6),
    code: h.weather_code?.[idx] ?? 0,
  };
}

/**
 * Hourly snapshot for a game's date + tee time. Wind arrives as km/h and is
 * converted to m/s (the unit Mongolian forecasts use).
 * @param {any} data @param {string} [dateStr] @param {string} [timeStr]
 * @returns {{ temp: number, feels: number, rainPct: number | null, windMs: number, code: number } | null}
 */
export function pickHour(data, dateStr, timeStr) {
  const idx = hourIndex(data, dateStr, timeStr);
  return idx < 0 ? null : hourAt(data.hourly, idx);
}

/**
 * The tee-time hour and the hours after it, as many as a round takes: each
 * one as pickHour gives it, with its own clock time ('09:00'). Shorter when
 * the forecast ends first; empty when the tee-time hour is not in it.
 * @param {any} data @param {string} [dateStr] @param {string} [timeStr] @param {number} [count]
 * @returns {{ time: string, temp: number, feels: number, rainPct: number | null, windMs: number, code: number }[]}
 */
export function pickHours(data, dateStr, timeStr, count = 6) {
  const idx = hourIndex(data, dateStr, timeStr);
  if (idx < 0) return [];
  const times = data.hourly.time;
  const out = [];
  for (let i = idx; i < Math.min(idx + count, times.length); i++) {
    out.push({ time: String(times[i]).slice(11, 16), ...hourAt(data.hourly, i) });
  }
  return out;
}

/**
 * @param {any} data @param {string} [dateStr]
 * @returns {{ max: number, min: number, rainPct: number | null, code: number } | null}
 */
export function pickDay(data, dateStr) {
  const d = data?.daily;
  if (!d?.time || !dateStr) return null;
  const idx = d.time.indexOf(dateStr);
  if (idx < 0) return null;
  return {
    max: Math.round(d.temperature_2m_max?.[idx] ?? 0),
    min: Math.round(d.temperature_2m_min?.[idx] ?? 0),
    rainPct: d.precipitation_probability_max?.[idx] ?? null,
    code: d.weather_code?.[idx] ?? 0,
  };
}

// What is worth a warning at tee time: wind from 8 m/s, rain from 60 %,
// frost from 0°.
export const WEATHER_WARN = { windMs: 8, rainPct: 60, coldC: 0 };

/**
 * The warnings an hour earns, in the order they are shown.
 * @param {{ temp: number, rainPct: number | null, windMs: number } | null | undefined} hour
 * @returns {('wind' | 'rain' | 'cold')[]}
 */
export function weatherWarnings(hour) {
  if (!hour) return [];
  const out = [];
  if (hour.windMs >= WEATHER_WARN.windMs) out.push('wind');
  if ((hour.rainPct ?? 0) >= WEATHER_WARN.rainPct) out.push('rain');
  if (hour.temp <= WEATHER_WARN.coldC) out.push('cold');
  return out;
}

/**
 * WMO weather code → icon name (src/icons.js) + i18n label key.
 * @param {number} code
 * @returns {{ icon: 'wx-sun' | 'wx-cloud-sun' | 'wx-cloud' | 'wx-fog' | 'wx-rain' | 'wx-snow' | 'wx-thunder', key: 'wxClear' | 'wxMostlyClear' | 'wxPartlyCloudy' | 'wxCloudy' | 'wxFog' | 'wxDrizzle' | 'wxFreezingRain' | 'wxRain' | 'wxHeavyRain' | 'wxSnow' | 'wxShowers' | 'wxSnowShowers' | 'wxThunder' }}
 */
export function wmoInfo(code) {
  if (code === 0) return { icon: 'wx-sun', key: 'wxClear' };
  if (code === 1) return { icon: 'wx-cloud-sun', key: 'wxMostlyClear' };
  if (code === 2) return { icon: 'wx-cloud-sun', key: 'wxPartlyCloudy' };
  if (code === 3) return { icon: 'wx-cloud', key: 'wxCloudy' };
  if (code === 45 || code === 48) return { icon: 'wx-fog', key: 'wxFog' };
  if (code >= 51 && code <= 55) return { icon: 'wx-rain', key: 'wxDrizzle' };
  if (code === 56 || code === 57 || code === 66 || code === 67) return { icon: 'wx-rain', key: 'wxFreezingRain' };
  if (code === 61 || code === 63) return { icon: 'wx-rain', key: 'wxRain' };
  if (code === 65) return { icon: 'wx-rain', key: 'wxHeavyRain' };
  if (code >= 71 && code <= 77) return { icon: 'wx-snow', key: 'wxSnow' };
  if (code >= 80 && code <= 82) return { icon: 'wx-rain', key: 'wxShowers' };
  if (code === 85 || code === 86) return { icon: 'wx-snow', key: 'wxSnowShowers' };
  if (code >= 95) return { icon: 'wx-thunder', key: 'wxThunder' };
  return { icon: 'wx-cloud', key: 'wxCloudy' };
}
