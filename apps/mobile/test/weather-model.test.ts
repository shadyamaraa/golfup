import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/data/games.ts';
import type { Forecast } from '../src/data/weather.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { ROUND_HOURS, wantsWeather, weatherBlock } from '../src/play/weather-model.ts';

const at = (iso: string) => new Date(iso).getTime();
const before = at('2026-05-15T08:00:00');   // the morning before the game
const game = (over: Partial<Game> = {}): Game => ({ id: 'g1', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club', ...over });

// Two days of hours the way Open-Meteo answers: the course's own clock, km/h.
const DAYS = ['2026-05-16', '2026-05-17'];
const time = DAYS.flatMap(d => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`));
type Hour = { temp?: number; feels?: number; rain?: number | null; kmh?: number; code?: number };
/** A calm, overcast forecast, with the hours named in `over` changed ('2026-05-16T09:00'). */
function forecast(over: Record<string, Hour> = {}, daily: Forecast['daily'] | null = {
  time: DAYS, weather_code: [3, 61], temperature_2m_max: [18.4, 12.6], temperature_2m_min: [5.6, -1.4], precipitation_probability_max: [10, 70],
}): Forecast {
  const hour = (i: number): Required<Hour> => ({ temp: 12 + (i % 24 - 9), feels: 10 + (i % 24 - 9), rain: 10, kmh: 14.4, code: 3, ...over[time[i]] });
  return {
    hourly: {
      time,
      temperature_2m: time.map((_, i) => hour(i).temp),
      apparent_temperature: time.map((_, i) => hour(i).feels),
      precipitation_probability: time.map((_, i) => hour(i).rain),
      wind_speed_10m: time.map((_, i) => hour(i).kmh),
      weather_code: time.map((_, i) => hour(i).code),
    },
    ...(daily ? { daily } : {}),
  };
}
const block = (g: Game, data: Forecast | null, now = before) => weatherBlock(g, data, { now, t });

test('a calm morning: one line folded, the hour in full and the hours of the round opened', () => {
  const w = block(game(), forecast());
  assert.deepEqual(w, {
    icon: 'wx-cloud',
    sky: 'Үүлэрхэг',
    temp: '12°',
    line: 'Салхи 4 м/с',
    alert: false,
    title: 'Бямба 5/16 · 09:20 · Үүлэрхэг',
    sub: 'Мэдрэгдэх 10° · Өдөртөө ↑18° ↓6°',
    wind: 'Салхи 4 м/с',
    rain: 'Бороо 10%',
    warnings: [],
    hours: [
      { time: '09:00', temp: '12°', wind: '4 м/с', tee: true },
      { time: '10:00', temp: '13°', wind: '4 м/с', tee: false },
      { time: '11:00', temp: '14°', wind: '4 м/с', tee: false },
      { time: '12:00', temp: '15°', wind: '4 м/с', tee: false },
      { time: '13:00', temp: '16°', wind: '4 м/с', tee: false },
      { time: '14:00', temp: '17°', wind: '4 м/с', tee: false },
    ],
  });
  assert.equal(w?.hours.length, ROUND_HOURS);
});

test('a warning takes the wind\'s place on the folded line, the first one with its number', () => {
  const windy = block(game(), forecast({ '2026-05-16T09:00': { kmh: 32.4 } }));
  assert.equal(windy?.line, 'Хүчтэй салхи 9 м/с');
  assert.equal(windy?.alert, true);
  assert.deepEqual(windy?.warnings, ['Хүчтэй салхи']);
  assert.equal(windy?.wind, 'Салхи 9 м/с', 'the wind itself is still told when opened');

  const wet = block(game(), forecast({ '2026-05-16T09:00': { rain: 70, code: 63 } }));
  assert.equal(wet?.line, 'Бороотой 70%');
  assert.equal(wet?.icon, 'wx-rain');
  assert.equal(wet?.sky, 'Бороотой');
  assert.deepEqual(wet?.warnings, ['Бороотой']);

  const frost = block(game(), forecast({ '2026-05-16T09:00': { temp: -2, feels: -7, code: 71 } }));
  assert.equal(frost?.temp, '-2°');
  assert.equal(frost?.line, 'Хүйтэн');
  assert.equal(frost?.icon, 'wx-snow');
  assert.equal(frost?.sub, 'Мэдрэгдэх -7° · Өдөртөө ↑18° ↓6°');

  const all = block(game(), forecast({ '2026-05-16T09:00': { temp: 0, rain: 60, kmh: 28.8 } }));
  assert.equal(all?.line, 'Хүчтэй салхи 8 м/с');
  assert.deepEqual(all?.warnings, ['Хүчтэй салхи', 'Бороотой', 'Хүйтэн']);

  // Just under each line: no warning.
  const near = block(game(), forecast({ '2026-05-16T09:00': { temp: 1, rain: 59, kmh: 25.2 } }));
  assert.equal(near?.alert, false);
  assert.equal(near?.line, 'Салхи 7 м/с');
});

test('what the forecast does not say is left out, not made up', () => {
  const noRain = block(game(), forecast({ '2026-05-16T09:00': { rain: null } }));
  assert.equal(noRain?.rain, null);
  assert.equal(noRain?.alert, false);
  const noDay = block(game(), forecast({}, null));
  assert.equal(noDay?.sub, 'Мэдрэгдэх 10°');
  // A tee time late on the forecast's last day: only the hours it has.
  const late = block(game({ date: '2026-05-17', time: '21:40' }), forecast());
  assert.deepEqual(late?.hours.map(h => h.time), ['21:00', '22:00', '23:00']);
  assert.equal(late?.title, 'Ням 5/17 · 21:40 · Үүлэрхэг');
  // An evening round runs past midnight.
  const evening = block(game({ time: '22:00' }), forecast());
  assert.deepEqual(evening?.hours.map(h => h.time), ['22:00', '23:00', '00:00', '01:00', '02:00', '03:00']);
});

test('no block: no forecast, a tee time that has passed, a game too far off or outside the forecast', () => {
  assert.equal(block(game(), null), null);
  assert.equal(block(game(), {}), null);
  assert.equal(block(game(), forecast(), at('2026-05-16T09:21:00')), null, 'teed off a minute ago');
  assert.notEqual(block(game(), forecast(), at('2026-05-16T09:20:00')), null, 'teeing off now');
  assert.equal(block(game({ date: '2026-05-18' }), forecast()), null, 'a day the forecast does not have');
  assert.equal(block(game({ date: '2026-06-20' }), forecast()), null, 'further than 16 days');
  assert.equal(block(game({ time: undefined }), forecast()), null);
  assert.equal(block(game({ date: undefined }), forecast()), null);
});

test('a forecast is asked for only when a game can have one', () => {
  assert.equal(wantsWeather(game(), before), true);
  assert.equal(wantsWeather(game(), at('2026-05-16T09:21:00')), false);
  assert.equal(wantsWeather(game({ date: '2026-06-20' }), before), false);
  assert.equal(wantsWeather(game({ time: '' }), before), false);
  assert.equal(wantsWeather(null, before), false);
});

test('in English', () => {
  setLang('en');
  try {
    const w = weatherBlock(game(), forecast({ '2026-05-16T09:00': { kmh: 32.4 } }), { now: before, t, lang: 'en' });
    assert.equal(w?.title, 'Saturday 5/16 · 09:20 · Overcast');
    assert.equal(w?.sub, 'Feels like 10° · Day ↑18° ↓6°');
    assert.equal(w?.line, 'Strong wind 9 m/s');
    assert.equal(w?.rain, 'Rain 10%');
    assert.deepEqual(w?.warnings, ['Strong wind']);
  } finally {
    setLang('mn');
  }
});
