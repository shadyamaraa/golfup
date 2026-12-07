// The weather block on a game's page (04), worked out from the game and the
// forecast alone so it can be tested without a phone. Which games get one,
// which hour is taken and what earns a warning are V1's rules, shared through
// @ubgolf/core/weather; this file turns them into the words the screen draws.
//
// Folded, the block is one line: the sky, the temperature at tee time and
// the wind — or, when the hour earns a warning, the first warning in the
// wind's place. Opened, it tells the tee-time hour in full and the hours of
// the round after it.
import { inForecastRange, pickDay, pickHour, pickHours, weatherWarnings, wmoInfo } from '@ubgolf/core/weather';
import type { Game } from '../data/games.ts';
import type { Forecast } from '../data/weather.ts';
import { shortDay, type Lang } from '../i18n/dates.ts';
import type { Key } from '../i18n/index.ts';
import type { T } from './list-model.ts';

/** How many hours the opened block shows: the tee-time hour and the round after it. */
export const ROUND_HOURS = 6;

export type WeatherIcon = ReturnType<typeof wmoInfo>['icon'];
export type WeatherHour = { time: string; temp: string; wind: string; tee: boolean };
export type WeatherBlock = {
  icon: WeatherIcon;
  /** The sky in a word: «Үүлэрхэг». */
  sky: string;
  /** «12°» at tee time. */
  temp: string;
  /** Beside it on the folded line: the wind, or the first warning. */
  line: string;
  /** The folded line is a warning. */
  alert: boolean;
  /** «Ням 5/16 · 09:20 · Үүлэрхэг» */
  title: string;
  /** «Мэдрэгдэх 10° · Өдөртөө ↑18° ↓6°» */
  sub: string;
  wind: string;
  /** «Бороо 10%»; null when the forecast gives no chance of rain. */
  rain: string | null;
  /** «Хүчтэй салхи», «Бороотой», «Хүйтэн»: only what the hour earns. */
  warnings: string[];
  hours: WeatherHour[];
};

const WARN_KEY: Record<ReturnType<typeof weatherWarnings>[number], Key> = {
  wind: 'wxWarnWind', rain: 'wxWarnRain', cold: 'wxWarnCold',
};
const deg = (n: number) => `${n}°`;

/** Is there a forecast to ask for? Not for a played game, nor one too far off. */
export const wantsWeather = (game: Game | null | undefined, now = Date.now()) => inForecastRange(game, now);

export function weatherBlock(
  game: Game,
  data: Forecast | null | undefined,
  { now = Date.now(), t, lang = 'mn' }: { now?: number; t: T; lang?: Lang },
): WeatherBlock | null {
  if (!data || !inForecastRange(game, now)) return null;
  const hour = pickHour(data, game.date, game.time);
  if (!hour) return null;
  const day = pickDay(data, game.date);
  const info = wmoInfo(hour.code);
  const sky = t(info.key);
  const speed = (ms: number) => `${ms} ${t('wxWindUnit')}`;
  const wind = `${t('wxWind')} ${speed(hour.windMs)}`;
  const warned = weatherWarnings(hour);
  // The first warning stands on the folded line with its number, where it has one.
  const first = warned[0];
  const line = first === 'wind' ? `${t('wxWarnWind')} ${speed(hour.windMs)}`
    : first === 'rain' ? `${t('wxWarnRain')} ${hour.rainPct}%`
    : first === 'cold' ? t('wxWarnCold')
    : wind;
  const when = shortDay(game.date, lang);
  return {
    icon: info.icon,
    sky,
    temp: deg(hour.temp),
    line,
    alert: warned.length > 0,
    title: [`${when.weekday} ${when.day}`.trim(), game.time, sky].filter(Boolean).join(' · '),
    sub: [`${t('wxFeels')} ${deg(hour.feels)}`, day ? `${t('wxDayRange')} ↑${deg(day.max)} ↓${deg(day.min)}` : null].filter(Boolean).join(' · '),
    wind,
    rain: hour.rainPct != null ? `${t('wxRainChance')} ${hour.rainPct}%` : null,
    warnings: warned.map(w => t(WARN_KEY[w])),
    hours: pickHours(data, game.date, game.time, ROUND_HOURS).map((h, i) => ({
      time: h.time, temp: deg(h.temp), wind: speed(h.windMs), tee: i === 0,
    })),
  };
}
