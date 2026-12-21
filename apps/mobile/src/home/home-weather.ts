// The weather beside the home's greeting (01), worked out from a forecast
// alone so it can be tested without a phone: how it is now at the course of
// the member's next game — at the club's own where they have none — as V1's
// home has it in its strip. Which hour of a forecast is read and how, and
// what a sky is called, are V1's rules, shared through @ubgolf/core/weather;
// the forecast itself is the one a game's page asks for (data/weather.ts),
// kept on the phone for an hour.
//
// Folded, it is the sky, the temperature and the wind at the greeting's
// side. Opened, it says where that is, what it feels like, the day's range,
// the wind and the chance of rain — and where the forecast comes from, which
// its licence asks to be said wherever it is shown.
import { MTBOGD_CONFIG } from '@ubgolf/core/config';
import { COURSE_GEO, pickDay, pickHour, wmoInfo } from '@ubgolf/core/weather';
import type { Forecast } from '../data/weather.ts';
import type { T } from '../play/list-model.ts';
import type { WeatherIcon } from '../play/weather-model.ts';
import { touch } from '../theme/tokens.ts';

/** The clock a forecast's hours are written on is Ulaanbaatar's — the request names it — eight hours ahead of UTC. */
const UB_AHEAD_S = 8 * 60 * 60;
/** No clock on earth is further from UTC than this. */
const FURTHEST_S = 14 * 60 * 60;

/**
 * Where the home's weather is of: the course of the member's next game, when
 * it is one the app knows the place of; the club's own course otherwise — for
 * a member with no game ahead, and for a game at a course typed by hand, for
 * which V1's home shows the weather of Ulaanbaatar's centre (it names no
 * place; the home names the place its weather is of, so it is the club's).
 */
export function weatherPlace(next: { location?: unknown } | null | undefined): string {
  const place = typeof next?.location === 'string' ? next.location.trim() : '';
  return place && Object.hasOwn(COURSE_GEO, place) ? place : MTBOGD_CONFIG.locationName;
}

/** How near a course the phone must be for the weather to be named by it, in kilometres. */
export const NEAR_COURSE_KM = 3;

/**
 * What the home calls the place the phone is at (the owner's word of
 * 2026-12-21: the weather where the member is): a course the app knows, when
 * the phone is on or by it; else the town the phone names; else «where you
 * are». Two courses on one ground (Forest City's) are told apart by the
 * member's next game where it is at one of them; else the first listed.
 */
export function herePlace(here: { lat: number; lon: number; town?: string | null }, t: T, next?: { location?: unknown } | null): string {
  const rad = (d: number) => (d * Math.PI) / 180;
  const km = (lat: number, lon: number) => {
    const a = Math.sin(rad(lat - here.lat) / 2) ** 2 + Math.cos(rad(here.lat)) * Math.cos(rad(lat)) * Math.sin(rad(lon - here.lon) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
  };
  const near = Object.entries(COURSE_GEO as Record<string, { lat: number; lon: number }>)
    .map(([name, geo]) => ({ name, d: km(geo.lat, geo.lon) }))
    .filter(c => c.d <= NEAR_COURSE_KM);
  const playing = typeof next?.location === 'string' ? near.find(c => c.name === next.location) : undefined;
  if (playing) return playing.name;
  const best = near.reduce<{ name: string; d: number } | null>((a, c) => (!a || c.d < a.d ? c : a), null);
  return best?.name ?? (here.town?.trim() || t('wxHere'));
}

/**
 * The day and the hour it is now on the clock a forecast's hours are written
 * on: by what the answer itself says that clock is ahead of UTC, and by
 * Ulaanbaatar's eight hours where it does not say. null for a moment that
 * is none.
 */
export function forecastNow(data: Forecast | null | undefined, now: number): { date: string; time: string } | null {
  const said = data?.utc_offset_seconds;
  const ahead = typeof said === 'number' && Number.isFinite(said) && Math.abs(said) <= FURTHEST_S ? said : UB_AHEAD_S;
  const at = new Date(now + ahead * 1000);
  if (isNaN(at.getTime())) return null;
  const iso = at.toISOString();
  return { date: iso.slice(0, 10), time: `${iso.slice(11, 13)}:00` };
}

/** The line of words the date is written on, in points, at the text size a phone comes with. */
export const DATE_LINE = 16;

/**
 * How far the date's row reaches into the room over it and under it, in
 * points. The row is as tall as a finger needs — the weather in it is
 * pressed — and yet takes the room of the one line of words the date is, so
 * the greeting stands where it stood before there was weather beside it.
 * That line grows with the text size the phone is set to (`fontScale`: 1 as
 * it comes, 1.3 for large text); once it is as tall as a finger needs,
 * nothing reaches out.
 */
export function rowReach(fontScale: number): number {
  const scale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  return Math.max(0, (touch - DATE_LINE * scale) / 2);
}

export type HomeWeather = {
  icon: WeatherIcon;
  /** «18°», at the greeting's side. */
  temp: string;
  /** «4 м/с» beside it; null where the forecast has no wind for the hour. */
  wind: string | null;
  /** What a screen reader is told of the three: «Цаг агаар: 18°, Үүлэрхэг, Салхи 4 м/с». */
  label: string;
  /** Opened — where it is the weather of: «Sky Resort Golf Club». */
  place: string;
  /** «Үүлэрхэг · Мэдрэгдэх 16° · Өдөртөө ↑22° ↓9°»: the sky in a word, then as much of the rest as the forecast has. */
  detail: string;
  /** «Салхи 4 м/с» */
  windLine: string | null;
  /** «Бороо 30%»; null when the forecast gives no chance of rain. */
  rain: string | null;
};

const real = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const deg = (n: number) => `${Math.round(n)}°`;

/**
 * The weather now at `place`, or null: no forecast, a moment that is none,
 * an hour the forecast does not reach, or one it has no temperature for —
 * the home then shows no weather, and says nothing of it.
 */
export function homeWeather(data: Forecast | null | undefined, place: string, now: number, t: T): HomeWeather | null {
  const when = forecastNow(data, now);
  const hours = data?.hourly;
  if (!when || !hours || !Array.isArray(hours.time)) return null;
  const at = hours.time.indexOf(`${when.date}T${when.time}`);
  // An hour with no temperature is no weather: the shared rule would read it as nought.
  if (at < 0 || !real(hours.temperature_2m?.[at])) return null;
  const hour = pickHour(data, when.date, when.time);
  if (!hour) return null;
  const sky = t(wmoInfo(hour.code).key);
  const windLine = real(hours.wind_speed_10m?.[at]) ? `${t('wxWind')} ${hour.windMs} ${t('wxWindUnit')}` : null;
  const days = data?.daily;
  const day = days && Array.isArray(days.time) ? days.time.indexOf(when.date) : -1;
  const range = day >= 0 && real(days?.temperature_2m_max?.[day]) && real(days?.temperature_2m_min?.[day]) ? pickDay(data, when.date) : null;
  return {
    icon: wmoInfo(hour.code).icon,
    temp: deg(hour.temp),
    wind: windLine ? `${hour.windMs} ${t('wxWindUnit')}` : null,
    label: `${t('weatherLabel')}: ${[deg(hour.temp), sky, windLine].filter(Boolean).join(', ')}`,
    place,
    detail: [
      sky,
      real(hours.apparent_temperature?.[at]) ? `${t('wxFeels')} ${deg(hour.feels)}` : null,
      range ? `${t('wxDayRange')} ↑${deg(range.max)} ↓${deg(range.min)}` : null,
    ].filter(Boolean).join(' · '),
    windLine,
    rain: real(hour.rainPct) ? `${t('wxRainChance')} ${Math.round(hour.rainPct)}%` : null,
  };
}
