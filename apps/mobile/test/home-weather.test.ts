import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURSE_GEO, geoForLocation } from '@ubgolf/core/weather';
import type { Forecast } from '../src/data/weather.ts';
import { DATE_LINE, NEAR_COURSE_KM, forecastNow, herePlace, homeWeather, rowReach, weatherPlace } from '../src/home/home-weather.ts';
import { setLang, t } from '../src/i18n/index.ts';

const CLUB = 'Sky Resort Golf Club';
const at = (iso: string) => new Date(iso).getTime();
// A Friday, half past ten in the morning in Ulaanbaatar: 02:30 UTC.
const NOW = at('2026-05-15T02:30:00Z');

// Two days of hours the way Open-Meteo answers: the clock the request names, km/h.
const DAYS = ['2026-05-15', '2026-05-16'];
const time = DAYS.flatMap(d => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`));
type Hour = { temp?: unknown; feels?: unknown; rain?: unknown; kmh?: unknown; code?: unknown };
/** A calm, overcast forecast, with the hours named in `over` changed ('2026-05-15T10:00'). */
function forecast(over: Record<string, Hour> = {}, rest: Partial<Forecast> = {}): Forecast {
  const hour = (i: number): Required<Hour> => ({ temp: 8 + (i % 24), feels: 6 + (i % 24), rain: 30, kmh: 14.4, code: 3, ...over[time[i]] });
  return {
    utc_offset_seconds: 28800,
    hourly: {
      time,
      temperature_2m: time.map((_, i) => hour(i).temp),
      apparent_temperature: time.map((_, i) => hour(i).feels),
      precipitation_probability: time.map((_, i) => hour(i).rain),
      wind_speed_10m: time.map((_, i) => hour(i).kmh),
      weather_code: time.map((_, i) => hour(i).code),
    } as Forecast['hourly'],
    daily: { time: DAYS, weather_code: [3, 61], temperature_2m_max: [22.4, 12.6], temperature_2m_min: [8.6, -1.4], precipitation_probability_max: [30, 70] },
    ...rest,
  };
}
const TEN = '2026-05-15T10:00';
const weather = (data: Forecast | null | undefined, now = NOW, place = CLUB) => homeWeather(data, place, now, t);

// ---- Where ----

test('where: the course of the member\'s next game, when the app knows its place', () => {
  assert.equal(weatherPlace({ location: 'Chinggis Khaan Golf Course' }), 'Chinggis Khaan Golf Course');
  assert.equal(weatherPlace({ location: 'Horizon Hills Golf & Country Club' }), 'Horizon Hills Golf & Country Club');
  assert.equal(weatherPlace({ location: `  ${CLUB} ` }), CLUB);
  // Blanks round a course's name are no part of it.
  assert.equal(weatherPlace({ location: '  Chinggis Khaan Golf Course ' }), 'Chinggis Khaan Golf Course');
});

test('where: the club\'s own course with no game ahead, and for a course typed by hand', () => {
  assert.equal(weatherPlace(null), CLUB);
  assert.equal(weatherPlace(undefined), CLUB);
  assert.equal(weatherPlace({}), CLUB);
  assert.equal(weatherPlace({ location: '' }), CLUB);
  assert.equal(weatherPlace({ location: '   ' }), CLUB);
  assert.equal(weatherPlace({ location: 'Хүй долоон худаг' }), CLUB);
  assert.equal(weatherPlace({ location: 'sky resort golf club' }), CLUB);   // a course is known by its name as it is written
  for (const odd of [7, true, ['Chinggis Khaan Golf Course'], { name: CLUB }]) assert.equal(weatherPlace({ location: odd }), CLUB);
  // A word every object answers to is no course.
  for (const word of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) assert.equal(weatherPlace({ location: word }), CLUB, word);
});

test('where: the club\'s own course is one the app knows the place of, so its weather is its own and not the city\'s', () => {
  assert.ok(Object.hasOwn(COURSE_GEO, weatherPlace(null)));
  assert.deepEqual(geoForLocation(weatherPlace(null)), COURSE_GEO[CLUB]);
  assert.notDeepEqual(geoForLocation(weatherPlace(null)), geoForLocation('Хүй долоон худаг'));
});

// ---- The row ----

test('the date\'s row: a finger\'s height that takes the room of the date\'s one line, whatever text size the phone is set to', () => {
  const room = (scale: number) => 44 - 2 * rowReach(scale);
  assert.equal(DATE_LINE, 16);
  assert.equal(rowReach(1), 14);
  assert.equal(room(1), 16);
  for (const scale of [0.85, 1, 1.15, 1.3, 1.5, 2, 2.5, 2.75]) assert.ok(Math.abs(room(scale) - 16 * scale) < 1e-9, String(scale));
  // Once the line is as tall as a finger needs, the row is the line and reaches nowhere.
  for (const scale of [2.75, 3, 3.1, 5]) assert.equal(rowReach(scale), 0, String(scale));
  // A size that is none is the size a phone comes with.
  for (const odd of [NaN, 0, -1, Infinity, -Infinity, undefined as unknown as number, '2' as unknown as number]) assert.equal(rowReach(odd), 14, String(odd));
});

// ---- When ----

test('now, on the forecast\'s own clock: the answer says how far ahead of UTC it is', () => {
  assert.deepEqual(forecastNow({ utc_offset_seconds: 28800 }, NOW), { date: '2026-05-15', time: '10:00' });
  assert.deepEqual(forecastNow({ utc_offset_seconds: 28800 }, at('2026-05-15T02:59:59Z')), { date: '2026-05-15', time: '10:00' });
  assert.deepEqual(forecastNow({ utc_offset_seconds: 28800 }, at('2026-05-15T03:00:00Z')), { date: '2026-05-15', time: '11:00' });
  // The day turns there before it turns in UTC.
  assert.deepEqual(forecastNow({ utc_offset_seconds: 28800 }, at('2026-05-15T16:00:00Z')), { date: '2026-05-16', time: '00:00' });
  assert.deepEqual(forecastNow({ utc_offset_seconds: 28800 }, at('2026-12-31T17:10:00Z')), { date: '2027-01-01', time: '01:00' });
  // Another clock, were the answer ever written on one.
  assert.deepEqual(forecastNow({ utc_offset_seconds: 0 }, NOW), { date: '2026-05-15', time: '02:00' });
  assert.deepEqual(forecastNow({ utc_offset_seconds: 32400 }, NOW), { date: '2026-05-15', time: '11:00' });
  assert.deepEqual(forecastNow({ utc_offset_seconds: -18000 }, NOW), { date: '2026-05-14', time: '21:00' });
  assert.deepEqual(forecastNow({ utc_offset_seconds: 20700 }, NOW), { date: '2026-05-15', time: '08:00' });   // a quarter-hour clock: its hour
});

test('now: Ulaanbaatar\'s eight hours where the answer does not say, or says what is no clock', () => {
  const eight = { date: '2026-05-15', time: '10:00' };
  assert.deepEqual(forecastNow({}, NOW), eight);
  assert.deepEqual(forecastNow(null, NOW), eight);
  assert.deepEqual(forecastNow(undefined, NOW), eight);
  for (const odd of [null, '28800', NaN, Infinity, -Infinity, 50401, -50401, 1e12, {}, [0]]) {
    assert.deepEqual(forecastNow({ utc_offset_seconds: odd } as unknown as Forecast, NOW), eight, String(odd));
  }
  // The furthest clocks there are still count.
  assert.deepEqual(forecastNow({ utc_offset_seconds: 50400 }, NOW), { date: '2026-05-15', time: '16:00' });
  assert.deepEqual(forecastNow({ utc_offset_seconds: -43200 }, NOW), { date: '2026-05-14', time: '14:00' });
});

test('now: a moment that is none is no hour', () => {
  for (const odd of [NaN, Infinity, -Infinity, 8.64e15 + 1]) assert.equal(forecastNow({ utc_offset_seconds: 28800 }, odd), null, String(odd));
});

// ---- What ----

test('a calm morning: the sky, the temperature and the wind folded; the place, the day and the rain opened', () => {
  assert.deepEqual(weather(forecast()), {
    icon: 'wx-cloud',
    temp: '18°',
    wind: '4 м/с',
    label: 'Цаг агаар: 18°, Үүлэрхэг, Салхи 4 м/с',
    place: 'Sky Resort Golf Club',
    detail: 'Үүлэрхэг · Мэдрэгдэх 16° · Өдөртөө ↑22° ↓9°',
    windLine: 'Салхи 4 м/с',
    rain: 'Бороо 30%',
  });
});

test('it is the hour it is now that is read, on the forecast\'s clock', () => {
  assert.equal(weather(forecast(), at('2026-05-15T00:10:00Z'))?.temp, '16°');   // 08:00 there
  assert.equal(weather(forecast(), at('2026-05-15T15:59:00Z'))?.temp, '31°');   // 23:00 there
  const next = weather(forecast(), at('2026-05-15T16:00:00Z'));                  // midnight there: the next day's first hour, and its range
  assert.deepEqual([next?.temp, next?.detail], ['8°', 'Үүлэрхэг · Мэдрэгдэх 6° · Өдөртөө ↑13° ↓-1°']);
  // Written on another clock, the same moment is another of its hours.
  assert.equal(weather(forecast({}, { utc_offset_seconds: 0 }))?.temp, '10°');
  // The forecast's very first hour is an hour of it, and so is its very last.
  assert.equal(weather(forecast(), at('2026-05-14T16:00:00Z'))?.temp, '8°');
  assert.equal(weather(forecast(), at('2026-05-16T15:59:00Z'))?.temp, '31°');
});

test('the place is named as it was given', () => {
  assert.equal(weather(forecast(), NOW, 'Chinggis Khaan Golf Course')?.place, 'Chinggis Khaan Golf Course');
});

test('the sky: its drawing and its word, by the code', () => {
  const sky = (code: unknown) => { const w = weather(forecast({ [TEN]: { code } })); return [w?.icon, w?.detail.split(' · ')[0]]; };
  assert.deepEqual(sky(0), ['wx-sun', 'Цэлмэг']);
  assert.deepEqual(sky(2), ['wx-cloud-sun', t('wxPartlyCloudy')]);
  assert.deepEqual(sky(45), ['wx-fog', t('wxFog')]);
  assert.deepEqual(sky(63), ['wx-rain', t('wxRain')]);
  assert.deepEqual(sky(73), ['wx-snow', t('wxSnow')]);
  assert.deepEqual(sky(96), ['wx-thunder', t('wxThunder')]);
  // A code that is none reads as V1 reads it.
  assert.deepEqual(sky(null), ['wx-sun', 'Цэлмэг']);
  assert.deepEqual(sky(1000), ['wx-thunder', t('wxThunder')]);
  assert.deepEqual(sky('x'), ['wx-cloud', 'Үүлэрхэг']);
});

test('numbers are whole: a half goes up, and below nought stays below', () => {
  assert.equal(weather(forecast({ [TEN]: { temp: 17.5 } }))?.temp, '18°');
  assert.equal(weather(forecast({ [TEN]: { temp: 17.49 } }))?.temp, '17°');
  assert.equal(weather(forecast({ [TEN]: { temp: -12.4 } }))?.temp, '-12°');
  assert.equal(weather(forecast({ [TEN]: { temp: -0.4 } }))?.temp, '0°');
  assert.equal(weather(forecast({ [TEN]: { temp: 0 } }))?.temp, '0°');
  assert.equal(weather(forecast({ [TEN]: { kmh: 28.8 } }))?.wind, '8 м/с');
  assert.equal(weather(forecast({ [TEN]: { kmh: 0 } }))?.wind, '0 м/с');
  assert.equal(weather(forecast({ [TEN]: { rain: 0 } }))?.rain, 'Бороо 0%');
  assert.equal(weather(forecast({ [TEN]: { rain: 99.6 } }))?.rain, 'Бороо 100%');
  assert.equal(weather(forecast({ [TEN]: { feels: -3.5 } }))?.detail, 'Үүлэрхэг · Мэдрэгдэх -3° · Өдөртөө ↑22° ↓9°');
});

test('what the forecast has not for the hour is left out, and the rest stands', () => {
  for (const odd of [null, undefined, 'x', NaN, Infinity]) {
    const calm = weather(forecast({ [TEN]: { kmh: odd } }));
    assert.deepEqual([calm?.wind, calm?.windLine, calm?.label], [null, null, 'Цаг агаар: 18°, Үүлэрхэг'], `wind ${odd}`);
    assert.equal(weather(forecast({ [TEN]: { rain: odd } }))?.rain, null, `rain ${odd}`);
    assert.equal(weather(forecast({ [TEN]: { feels: odd } }))?.detail, 'Үүлэрхэг · Өдөртөө ↑22° ↓9°', `feels ${odd}`);
  }
  const daily = (over: Partial<NonNullable<Forecast['daily']>> | null) =>
    weather(forecast({}, { daily: over === null ? undefined : { time: DAYS, temperature_2m_max: [22.4, 12.6], temperature_2m_min: [8.6, -1.4], ...over } }))?.detail;
  assert.equal(daily(null), 'Үүлэрхэг · Мэдрэгдэх 16°');
  assert.equal(daily({ time: ['2026-05-16'] }), 'Үүлэрхэг · Мэдрэгдэх 16°');                                       // today is not among its days
  assert.equal(daily({ time: 'x' as unknown as string[] }), 'Үүлэрхэг · Мэдрэгдэх 16°');
  // Days that are no list: the day's own name is a word today is found in, at its first place.
  assert.equal(daily({ time: '2026-05-15' as unknown as string[] }), 'Үүлэрхэг · Мэдрэгдэх 16°');
  assert.equal(daily({ time: undefined }), 'Үүлэрхэг · Мэдрэгдэх 16°');
  assert.equal(daily({ temperature_2m_max: [null, 12.6] }), 'Үүлэрхэг · Мэдрэгдэх 16°');                            // half a range is none
  assert.equal(daily({ temperature_2m_min: undefined }), 'Үүлэрхэг · Мэдрэгдэх 16°');
  assert.equal(daily({ temperature_2m_max: ['22' as unknown as number, 1] }), 'Үүлэрхэг · Мэдрэгдэх 16°');
  // Neither: the line is the sky alone, and nothing else is lost.
  const bare = weather(forecast({ [TEN]: { feels: null } }, { daily: undefined }));
  assert.deepEqual([bare?.detail, bare?.temp, bare?.place], ['Үүлэрхэг', '18°', 'Sky Resort Golf Club']);
});

test('no weather: no forecast, an hour it does not reach, an hour with no temperature', () => {
  assert.equal(weather(null), null);
  assert.equal(weather(undefined), null);
  assert.equal(weather({}), null);
  assert.equal(weather({ hourly: {} }), null);
  assert.equal(weather(forecast(), at('2026-05-14T15:59:00Z')), null);   // the hour before its first
  assert.equal(weather(forecast(), at('2026-05-16T16:00:00Z')), null);   // the hour after its last
  assert.equal(weather(forecast(), NaN), null);
  for (const odd of [null, undefined, '18', NaN, Infinity, {}]) assert.equal(weather(forecast({ [TEN]: { temp: odd } })), null, `temp ${odd}`);
  // An answer whose hours are no list — a word has places a letter is found at.
  assert.equal(weather({ hourly: { time: TEN as unknown as string[], temperature_2m: [18] } }), null);
  assert.equal(weather({ hourly: { time: { 0: TEN } as unknown as string[], temperature_2m: [18] } }), null);
  // Hours with nothing beside them.
  assert.equal(weather({ hourly: { time } }), null);
  // An hour named twice is read where the shared rule reads it, at its first.
  assert.equal(weather({ hourly: { time: [TEN, TEN], temperature_2m: [null, 18] } }), null);
  assert.equal(weather({ hourly: { time: [TEN, TEN], temperature_2m: [18, null] } })?.temp, '18°');
});

test('in English', () => {
  setLang('en');
  try {
    assert.deepEqual(weather(forecast()), {
      icon: 'wx-cloud',
      temp: '18°',
      wind: '4 m/s',
      label: 'Weather: 18°, Overcast, Wind 4 m/s',
      place: 'Sky Resort Golf Club',
      detail: 'Overcast · Feels like 16° · Day ↑22° ↓9°',
      windLine: 'Wind 4 m/s',
      rain: 'Rain 30%',
    });
  } finally { setLang('mn'); }
});

test('where the phone is: the course it is on, else the town, else «where you are»', () => {
  setLang('mn');
  const sky = COURSE_GEO['Sky Resort Golf Club'];
  assert.equal(herePlace({ lat: sky.lat + 0.005, lon: sky.lon, town: 'Улаанбаатар' }, t), 'Sky Resort Golf Club');
  // About 11 km off: past NEAR_COURSE_KM, the town names it.
  assert.ok(NEAR_COURSE_KM < 11);
  assert.equal(herePlace({ lat: sky.lat + 0.1, lon: sky.lon, town: ' Улаанбаатар ' }, t), 'Улаанбаатар');
  assert.equal(herePlace({ lat: 40, lon: -3, town: null }, t), 'Таны байршил');
  assert.equal(herePlace({ lat: 40, lon: -3, town: '  ' }, t), 'Таны байршил');
  // Two courses on one ground: the member's next game tells which, else the first listed.
  const fc = COURSE_GEO['Forest City Legacy Golf Course'];
  assert.equal(herePlace({ lat: fc.lat, lon: fc.lon }, t, { location: 'Forest City Legacy Golf Course' }), 'Forest City Legacy Golf Course');
  assert.equal(herePlace({ lat: fc.lat, lon: fc.lon }, t, { location: 'Sky Resort Golf Club' }), 'Forest City Classic Golf Course');
  assert.equal(herePlace({ lat: fc.lat, lon: fc.lon }, t, null), 'Forest City Classic Golf Course');
  setLang('en');
  assert.equal(herePlace({ lat: 40, lon: -3 }, t), 'Where you are');
  setLang('mn');
});
