import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES, HOME_COUNTRY, countryFlag, countryList, countryOf, isCountry, phoneWithCountry } from '@ubgolf/core/countries';
import { toE164 } from '@ubgolf/core/phone-auth';

test('the list: every country once, by a code of two capitals, a calling code of figures, a name in both languages', () => {
  const codes = COUNTRIES.map(c => c.code);
  assert.equal(new Set(codes).size, codes.length);
  for (const c of COUNTRIES) {
    assert.match(c.code, /^[A-Z]{2}$/, c.code);
    assert.match(c.dial, /^[1-9]\d{0,2}$/, c.code);
    assert.match(c.mn, /[А-ЯӨҮа-яөү]/, c.code);
    assert.match(c.en, /^[A-Z][A-Za-zü .'-]+$/, c.code);
  }
  assert.equal(HOME_COUNTRY, 'MN');
  assert.equal(countryOf('MN')?.dial, '976');
  assert.ok(Object.isFrozen(COUNTRIES) && Object.isFrozen(COUNTRIES[0]));
});

test('a code is read as kept, and nothing else is a country', () => {
  assert.equal(countryOf('KR')?.en, 'South Korea');
  for (const v of ['kr', 'KOR', ' KR', '', null, undefined, 7, ['KR'], { code: 'KR' }, 'toString', '__proto__']) {
    assert.equal(countryOf(v), null, String(v));
    assert.equal(isCountry(v), false, String(v));
  }
});

test('the picker: Mongolia first, the rest by name in the language; a search by name in either language, code or calling code', () => {
  for (const lang of ['mn', 'en'] as const) {
    const list = countryList(lang);
    assert.equal(list.length, COUNTRIES.length);
    assert.equal(list[0].code, 'MN');
    const rest = list.slice(1).map(c => c[lang]);
    assert.deepEqual(rest, [...rest].sort((a, b) => a.localeCompare(b, lang)));
  }
  const codes = (lang: 'mn' | 'en', q: unknown) => countryList(lang, q as string).map(c => c.code);
  assert.deepEqual(codes('mn', 'солон'), ['KR']);
  assert.deepEqual(codes('en', 'korea'), ['KR']);
  assert.deepEqual(codes('en', 'Солонгос'), ['KR'], 'a Mongolian name is found in English too');
  assert.deepEqual(codes('mn', '+82'), ['KR']);
  assert.deepEqual(codes('mn', '97').sort(), ['AE', 'MN'].sort());
  assert.deepEqual(codes('en', 'jp'), ['JP']);
  assert.deepEqual(codes('en', '  '), countryList('en').map(c => c.code));
  assert.deepEqual(codes('en', null), countryList('en').map(c => c.code));
  assert.deepEqual(codes('en', 'zzzz'), []);
});

test('a flag is drawn from the code; none for what is no country', () => {
  assert.equal(countryFlag('MN'), '\u{1F1F2}\u{1F1F3}');
  assert.equal(countryFlag('KR'), '\u{1F1F0}\u{1F1F7}');
  for (const v of ['XX', 'mn', '', null]) assert.equal(countryFlag(v), '', String(v));
});

test('the number signed in with: as typed for Mongolia, with the calling code for any other', () => {
  assert.equal(phoneWithCountry('MN', ' 9911 2233 '), '9911 2233');
  assert.equal(phoneWithCountry('KR', '010-1234-5678'), '+821012345678');
  assert.equal(phoneWithCountry('US', '(415) 555-2671'), '+14155552671');
  assert.equal(phoneWithCountry('JP', '+81 90 1234 5678'), '+81 90 1234 5678', 'a number typed with its own + is left as typed');
  assert.equal(phoneWithCountry('KR', ' - '), '');
  assert.equal(phoneWithCountry('KR', ''), '');
  for (const bad of ['XX', null, undefined]) assert.equal(phoneWithCountry(bad, '9911 2233'), '9911 2233', String(bad));
  // … and the server reads each as the same phone it is (phone-auth.js: toE164).
  assert.equal(toE164(phoneWithCountry('MN', '9911 2233')), '+97699112233');
  assert.equal(toE164(phoneWithCountry('KR', '010-1234-5678')), '+821012345678');
  assert.equal(toE164(phoneWithCountry('US', '(415) 555-2671')), '+14155552671');
  assert.equal(toE164(phoneWithCountry('GB', '07700 900123')), '+447700900123');
});
