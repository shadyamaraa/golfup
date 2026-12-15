// packages/core/src/weather.js — how a game's weather is read out of an
// Open-Meteo forecast: the rules V1's game page and V2's share.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COURSE_GEO, FORECAST_DAYS, WEATHER_WARN, forecastUrl, geoForLocation, inForecastRange,
  pickDay, pickHour, pickHours, weatherWarnings, wmoInfo
} from '../packages/core/src/weather.js';
import * as v1 from '../src/weather.js';

const at = (date, time) => new Date(`${date}T${time}`).getTime();

// Two days of hours, the way the API answers: local clock, km/h, per cent.
const hours = (date) => Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00`);
const time = [...hours('2026-05-16'), ...hours('2026-05-17')];
const data = {
  hourly: {
    time,
    temperature_2m: time.map((_, i) => 3.4 + i * 0.5),
    apparent_temperature: time.map((_, i) => 1.6 + i * 0.5),
    precipitation_probability: time.map((_, i) => (i === 9 ? null : i)),
    wind_speed_10m: time.map((_, i) => i * 1.6),         // km/h: 09:00 is 14.4 km/h = 4 m/s
    weather_code: time.map((_, i) => (i === 10 ? 61 : 3)),
  },
  daily: {
    time: ['2026-05-16', '2026-05-17'],
    weather_code: [3, 61],
    temperature_2m_max: [18.4, 12.6],
    temperature_2m_min: [5.5, -1.4],
    precipitation_probability_max: [10, null],
  },
};

test('a course is found by its name; any other place reads as Ulaanbaatar', () => {
  assert.deepEqual(geoForLocation('Sky Resort Golf Club'), COURSE_GEO['Sky Resort Golf Club']);
  assert.deepEqual(geoForLocation('Somewhere else'), { lat: 47.9188, lon: 106.9176 });
  assert.deepEqual(geoForLocation(undefined), { lat: 47.9188, lon: 106.9176 });
});

test('the request: the course, the hourly and daily fields, Ulaanbaatar\'s clock, 16 days', () => {
  const url = new URL(forecastUrl('Sky Resort Golf Club'));
  assert.equal(url.origin + url.pathname, 'https://api.open-meteo.com/v1/forecast');
  assert.equal(url.searchParams.get('latitude'), '47.880971');
  assert.equal(url.searchParams.get('longitude'), '107.042176');
  assert.equal(url.searchParams.get('hourly'), 'temperature_2m,apparent_temperature,precipitation_probability,wind_speed_10m,weather_code');
  assert.equal(url.searchParams.get('daily'), 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max');
  assert.equal(url.searchParams.get('timezone'), 'Asia/Ulaanbaatar');
  assert.equal(url.searchParams.get('forecast_days'), String(FORECAST_DAYS));
});

test('a game has weather from now until the forecast ends, and only with a date and a tee time', () => {
  const now = at('2026-05-16', '08:00');
  const game = (date, time) => ({ date, time });
  assert.equal(inForecastRange(game('2026-05-16', '09:20'), now), true);
  assert.equal(inForecastRange(game('2026-05-16', '08:00'), now), true, 'teeing off this minute');
  assert.equal(inForecastRange(game('2026-05-16', '07:59'), now), false, 'the tee time has passed');
  assert.equal(inForecastRange(game('2026-06-01', '08:00'), now), true, 'exactly 16 days out');
  assert.equal(inForecastRange(game('2026-06-01', '08:01'), now), false, 'past the forecast');
  assert.equal(inForecastRange(game('2026-05-17', ''), now), false);
  assert.equal(inForecastRange(game('', '09:20'), now), false);
  assert.equal(inForecastRange(game('not a date', '09:20'), now), false);
  assert.equal(inForecastRange(null, now), false);
});

test('the tee-time hour: rounded, wind in m/s, rain as it comes', () => {
  assert.deepEqual(pickHour(data, '2026-05-16', '09:20'), { temp: 8, feels: 6, rainPct: null, windMs: 4, code: 3 });
  assert.deepEqual(pickHour(data, '2026-05-16', '10:00'), { temp: 8, feels: 7, rainPct: 10, windMs: 4, code: 61 });
  assert.equal(pickHour(data, '2026-05-16', '9:05').temp, 8, 'an hour written without its zero');
  assert.equal(pickHour(data, '2026-05-18', '09:00'), null, 'a day the forecast does not have');
  assert.equal(pickHour(data, '', '09:00'), null);
  assert.equal(pickHour(null, '2026-05-16', '09:00'), null);
  assert.equal(pickHour({}, '2026-05-16', '09:00'), null);
  // No tee time reads as noon, as it always has.
  assert.deepEqual(pickHour(data, '2026-05-16', undefined), pickHour(data, '2026-05-16', '12:00'));
});

test('the hours of a round: from the tee-time hour on, over midnight, no further than the forecast', () => {
  const six = pickHours(data, '2026-05-16', '09:20');
  assert.deepEqual(six.map(h => h.time), ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00']);
  assert.deepEqual({ ...six[0], time: undefined }, { ...pickHour(data, '2026-05-16', '09:20'), time: undefined });
  assert.equal(six[1].code, 61);
  assert.deepEqual(pickHours(data, '2026-05-16', '22:10').map(h => h.time), ['22:00', '23:00', '00:00', '01:00', '02:00', '03:00']);
  assert.deepEqual(pickHours(data, '2026-05-17', '21:00').map(h => h.time), ['21:00', '22:00', '23:00'], 'the forecast ends');
  assert.deepEqual(pickHours(data, '2026-05-16', '09:20', 2).map(h => h.time), ['09:00', '10:00']);
  assert.deepEqual(pickHours(data, '2026-05-18', '09:00'), []);
  assert.deepEqual(pickHours(null, '2026-05-16', '09:00'), []);
});

test('the day: high, low, rain', () => {
  assert.deepEqual(pickDay(data, '2026-05-16'), { max: 18, min: 6, rainPct: 10, code: 3 });
  assert.deepEqual(pickDay(data, '2026-05-17'), { max: 13, min: -1, rainPct: null, code: 61 });
  assert.equal(pickDay(data, '2026-05-18'), null);
  assert.equal(pickDay(null, '2026-05-16'), null);
});

test('warnings: wind from 8 m/s, rain from 60 %, frost from 0°, in that order', () => {
  assert.deepEqual(WEATHER_WARN, { windMs: 8, rainPct: 60, coldC: 0 });
  const calm = { temp: 12, feels: 10, rainPct: 10, windMs: 4, code: 3 };
  assert.deepEqual(weatherWarnings(calm), []);
  assert.deepEqual(weatherWarnings({ ...calm, windMs: 7 }), []);
  assert.deepEqual(weatherWarnings({ ...calm, windMs: 8 }), ['wind']);
  assert.deepEqual(weatherWarnings({ ...calm, rainPct: 59 }), []);
  assert.deepEqual(weatherWarnings({ ...calm, rainPct: 60 }), ['rain']);
  assert.deepEqual(weatherWarnings({ ...calm, rainPct: null }), []);
  assert.deepEqual(weatherWarnings({ ...calm, temp: 1 }), []);
  assert.deepEqual(weatherWarnings({ ...calm, temp: 0 }), ['cold']);
  assert.deepEqual(weatherWarnings({ temp: -3, rainPct: 80, windMs: 11 }), ['wind', 'rain', 'cold']);
  assert.deepEqual(weatherWarnings(null), []);
});

test('a weather code has an icon and a name; an unknown one reads as overcast', () => {
  assert.deepEqual(wmoInfo(0), { icon: 'wx-sun', key: 'wxClear' });
  assert.deepEqual(wmoInfo(2), { icon: 'wx-cloud-sun', key: 'wxPartlyCloudy' });
  assert.deepEqual(wmoInfo(48), { icon: 'wx-fog', key: 'wxFog' });
  assert.deepEqual(wmoInfo(53), { icon: 'wx-rain', key: 'wxDrizzle' });
  assert.deepEqual(wmoInfo(66), { icon: 'wx-rain', key: 'wxFreezingRain' });
  assert.deepEqual(wmoInfo(65), { icon: 'wx-rain', key: 'wxHeavyRain' });
  assert.deepEqual(wmoInfo(75), { icon: 'wx-snow', key: 'wxSnow' });
  assert.deepEqual(wmoInfo(81), { icon: 'wx-rain', key: 'wxShowers' });
  assert.deepEqual(wmoInfo(86), { icon: 'wx-snow', key: 'wxSnowShowers' });
  assert.deepEqual(wmoInfo(99), { icon: 'wx-thunder', key: 'wxThunder' });
  assert.deepEqual(wmoInfo(4), { icon: 'wx-cloud', key: 'wxCloudy' });
});

test('V1 still finds all of it in src/weather.js, beside its own fetch', () => {
  for (const name of ['COURSE_GEO', 'FORECAST_DAYS', 'geoForLocation', 'pickHour', 'pickDay', 'wmoInfo', 'inForecastRange', 'weatherWarnings']) {
    assert.ok(name in v1, name);
  }
  assert.equal(v1.pickHour, pickHour);
  assert.equal(typeof v1.getForecast, 'function');
  assert.equal(typeof v1.ubNowParts, 'function');
});
