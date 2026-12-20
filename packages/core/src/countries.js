// The countries a member can say they are from, and the calling code of
// each (the owner's ask of 2026-12-20: the app is to be ready for players
// from other countries — a country and a phone's country code to pick).
//
// A short list, chosen by the builder: Mongolia, its neighbours, the
// countries golfers come to Mongolia from most, and the big golfing ones.
// A country not here is simply not offered yet; adding one is a line.
// `code` is the ISO 3166-1 alpha-2 code, kept in the member's record
// (users/{id}/country); `dial` the calling code without the «+».
//
// Pure: nothing here reads a clock, a phone or the database.

/** @type {readonly { code: string, dial: string, mn: string, en: string }[]} */
export const COUNTRIES = Object.freeze([
  { code: 'MN', dial: '976', mn: 'Монгол', en: 'Mongolia' },
  { code: 'KR', dial: '82', mn: 'Өмнөд Солонгос', en: 'South Korea' },
  { code: 'JP', dial: '81', mn: 'Япон', en: 'Japan' },
  { code: 'CN', dial: '86', mn: 'Хятад', en: 'China' },
  { code: 'RU', dial: '7', mn: 'Орос', en: 'Russia' },
  { code: 'KZ', dial: '7', mn: 'Казахстан', en: 'Kazakhstan' },
  { code: 'KG', dial: '996', mn: 'Киргиз', en: 'Kyrgyzstan' },
  { code: 'UZ', dial: '998', mn: 'Узбекистан', en: 'Uzbekistan' },
  { code: 'HK', dial: '852', mn: 'Хонконг', en: 'Hong Kong' },
  { code: 'TW', dial: '886', mn: 'Тайвань', en: 'Taiwan' },
  { code: 'SG', dial: '65', mn: 'Сингапур', en: 'Singapore' },
  { code: 'TH', dial: '66', mn: 'Тайланд', en: 'Thailand' },
  { code: 'VN', dial: '84', mn: 'Вьетнам', en: 'Vietnam' },
  { code: 'MY', dial: '60', mn: 'Малайз', en: 'Malaysia' },
  { code: 'PH', dial: '63', mn: 'Филиппин', en: 'Philippines' },
  { code: 'ID', dial: '62', mn: 'Индонез', en: 'Indonesia' },
  { code: 'IN', dial: '91', mn: 'Энэтхэг', en: 'India' },
  { code: 'AE', dial: '971', mn: 'Арабын Нэгдсэн Эмират', en: 'United Arab Emirates' },
  { code: 'TR', dial: '90', mn: 'Турк', en: 'Türkiye' },
  { code: 'AU', dial: '61', mn: 'Австрали', en: 'Australia' },
  { code: 'NZ', dial: '64', mn: 'Шинэ Зеланд', en: 'New Zealand' },
  { code: 'US', dial: '1', mn: 'АНУ', en: 'United States' },
  { code: 'CA', dial: '1', mn: 'Канад', en: 'Canada' },
  { code: 'MX', dial: '52', mn: 'Мексик', en: 'Mexico' },
  { code: 'BR', dial: '55', mn: 'Бразил', en: 'Brazil' },
  { code: 'GB', dial: '44', mn: 'Их Британи', en: 'United Kingdom' },
  { code: 'IE', dial: '353', mn: 'Ирланд', en: 'Ireland' },
  { code: 'DE', dial: '49', mn: 'Герман', en: 'Germany' },
  { code: 'FR', dial: '33', mn: 'Франц', en: 'France' },
  { code: 'IT', dial: '39', mn: 'Итали', en: 'Italy' },
  { code: 'ES', dial: '34', mn: 'Испани', en: 'Spain' },
  { code: 'NL', dial: '31', mn: 'Нидерланд', en: 'Netherlands' },
  { code: 'BE', dial: '32', mn: 'Бельги', en: 'Belgium' },
  { code: 'CH', dial: '41', mn: 'Швейцарь', en: 'Switzerland' },
  { code: 'AT', dial: '43', mn: 'Австри', en: 'Austria' },
  { code: 'SE', dial: '46', mn: 'Швед', en: 'Sweden' },
  { code: 'NO', dial: '47', mn: 'Норвеги', en: 'Norway' },
  { code: 'DK', dial: '45', mn: 'Дани', en: 'Denmark' },
  { code: 'FI', dial: '358', mn: 'Финланд', en: 'Finland' },
  { code: 'PL', dial: '48', mn: 'Польш', en: 'Poland' },
  { code: 'CZ', dial: '420', mn: 'Чех', en: 'Czechia' },
  { code: 'HU', dial: '36', mn: 'Унгар', en: 'Hungary' },
  { code: 'UA', dial: '380', mn: 'Украин', en: 'Ukraine' },
  { code: 'ZA', dial: '27', mn: 'Өмнөд Африк', en: 'South Africa' },
].map(Object.freeze));

/** The country Mongolia's members are from unless they say otherwise. */
export const HOME_COUNTRY = 'MN';

/** The country with that code, or null: a code is two capital letters, as kept. */
export function countryOf(code) {
  return typeof code === 'string' ? COUNTRIES.find(c => c.code === code) ?? null : null;
}

/** Whether a record's value is a country of the list. */
export const isCountry = (code) => countryOf(code) !== null;

/**
 * The list as a picker shows it in `lang` ('mn' | 'en'): Mongolia first, the
 * rest by name in that language; only those whose name, code or calling code
 * holds what was typed in `find` (letters in any case, a «+» or not).
 */
export function countryList(lang, find = '') {
  const key = lang === 'en' ? 'en' : 'mn';
  const q = String(find ?? '').trim().toLocaleLowerCase().replace(/^\+/, '');
  const rest = COUNTRIES.filter(c => c.code !== HOME_COUNTRY).slice().sort((a, b) => a[key].localeCompare(b[key], key));
  const all = [...COUNTRIES.filter(c => c.code === HOME_COUNTRY), ...rest];
  if (!q) return all;
  return all.filter(c => c[key].toLocaleLowerCase().includes(q) || c.mn.toLocaleLowerCase().includes(q)
    || c.en.toLocaleLowerCase().includes(q) || c.code.toLowerCase() === q || c.dial.startsWith(q));
}

/** A country's flag, drawn by the phone from the code's two letters. */
export function countryFlag(code) {
  if (!isCountry(code)) return '';
  return String.fromCodePoint(...[...code].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65));
}

/**
 * The number a member types after a country's calling code, as the sign-in
 * sends it: as typed for Mongolia (phone-auth.js reads a bare 8-figure number
 * as Mongolian, as it always has), and `+<dial><figures>` for any other.
 * A code that is no country's is read as Mongolia's. '' when nothing but
 * space and signs was typed.
 */
export function phoneWithCountry(code, typed) {
  const raw = String(typed ?? '').trim();
  const country = countryOf(code);
  if (!country || country.code === HOME_COUNTRY || raw.startsWith('+')) return raw;
  const figures = raw.replace(/\D/g, '').replace(/^0+/, '');
  return figures ? `+${country.dial}${figures}` : '';
}
