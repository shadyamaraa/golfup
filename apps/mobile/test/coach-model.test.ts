import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanProfile, slotId } from '@ubgolf/core/coaching';
import { cleanProgram } from '@ubgolf/core/coaching-programs';
import {
  amountFigures, bioLines, coachState, dayTitle, noteLine, pricesLine, wholeMoment, type CoachRead, type CoachView, type Ctx,
} from '../src/coaching/coach-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

// A moment on the phone's own clock, in May 2026, whatever zone the test runs in. The 15th is a Friday.
const at = (day: number, h = 0, m = 0) => new Date(2026, 4, day, h, m).getTime();
const NOW = at(15, 13, 30);
const NEXT_YEAR = new Date(2027, 0, 4, 10).getTime();
const ME = 'u_1778000000000_me01';
const BAYAR = 'u_1770000000001_bayar1';
const PIC = 'data:image/png;base64,iVBORw0KGgo=';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- One coach, as the database hands them over (the coach of scripts/test-lesson-booking.mjs) ----

type Raw = Record<string, unknown>;
const COACH = { active: true, bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', price30: 50000, price60: 80000, approvedBy: 'admin_uid', approvedAt: 1 };
const MEMBER = { id: BAYAR, username: 'bayaraa', firstName: 'Баярсайхан', lastName: 'Нямдорж' };
const slot = (start: number, minutes = 60, status = 'open', price = 80000): [string, Raw] => [slotId(start), { start, minutes, status, price, createdAt: 1 }];
const SLOTS = Object.fromEntries([
  slot(at(14, 10), 60, 'booked'),                  // yesterday's
  slot(at(15, 13), 60, 'open'),                    // began half an hour ago
  slot(at(15, 13, 30), 30, 'open', 50000),         // begins this moment: no longer to come
  slot(at(15, 18)),                                // tonight
  slot(at(16, 10)), slot(at(16, 11)), slot(at(16, 12), 30, 'open', 50000),
  slot(at(18, 10), 60, 'booked'),                  // somebody's lesson
  slot(at(20, 9), 60, 'booked'),                   // somebody's lesson
  slot(at(20, 9, 30), 30, 'open', 50000),          // open, and across that lesson: not one to take
  slot(at(23, 10), 60, 'open', 0),                 // open, and no price set
  slot(NEXT_YEAR),                                 // a Monday of another year
]);
const program = (title: string, more: Raw = {}) => ({ title, level: 'all', summary: '', options: [], people: 1, hasPoster: false, active: true, createdAt: 1, updatedAt: 1, ...more });
const PROGRAMS = {
  p_begin: program('Анхан шатны багц сургалт', { level: 'beginner', thumb: PIC, createdAt: at(10), options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }] }),
  p_kids: program('Хүүхдийн зуны сургалт', { createdAt: at(2), options: [{ label: 'Үнэ тохирно', price: 0 }] }),
  p_short: program('Богино тоглолт', { level: 'intermediate', createdAt: at(12), options: [{ label: '1 сар', price: 350000 }] }),
  p_draft: program('Ноорог', { active: false, createdAt: at(13) }),
};
/** Everything the page asks for, read. */
const WHOLE: CoachRead = { coach: COACH, member: MEMBER, slots: SLOTS, programs: PROGRAMS };
const deepFreeze = (v: unknown): unknown => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
deepFreeze(WHOLE);

const CTX: Ctx = { memberId: ME, now: NOW, lang: 'mn', t };
const state = (read: CoachRead, more: Partial<Ctx> = {}, coachId = BAYAR) => coachState(read, coachId, { ...CTX, ...more });
const pageOf = (read: CoachRead, more: Partial<Ctx> = {}): CoachView => {
  const s = state(read, more);
  assert.equal(s.state, 'page');
  if (s.state !== 'page') throw new Error('no page');
  return s.page;
};

// ---- Words the page and the two steps share ----

test('a day\'s title: today and tomorrow by their names, then the day said whole, its year with it when that is another one', () => {
  assert.equal(dayTitle('2026-05-15', at(15, 18), NOW, 'mn', t), 'Өнөөдөр · Баасан');
  assert.equal(dayTitle('2026-05-16', at(16, 10), NOW, 'mn', t), 'Маргааш · Бямба');
  assert.equal(dayTitle('2026-05-17', at(17, 10), NOW, 'mn', t), '5-р сарын 17 · Ням');
  assert.equal(dayTitle('2026-06-06', at(37, 10), NOW, 'mn', t), '6-р сарын 6 · Бямба');
  assert.equal(dayTitle('2027-01-04', NEXT_YEAR, NOW, 'mn', t), '2027 оны 1-р сарын 4 · Даваа');
  // A minute before midnight, tomorrow is a minute away and still tomorrow.
  assert.equal(dayTitle('2026-05-16', at(16, 10), at(15, 23, 59), 'mn', t), 'Маргааш · Бямба');
  assert.equal(dayTitle('2026-05-16', at(16, 10), at(16, 0, 0), 'mn', t), 'Өнөөдөр · Бямба');
  // Across a new year: tomorrow needs no year; the day after has its own, and so has a day gone by.
  const EVE = new Date(2026, 11, 31, 13, 30).getTime();
  assert.equal(dayTitle('2027-01-01', new Date(2027, 0, 1, 10).getTime(), EVE, 'mn', t), 'Маргааш · Баасан');
  assert.equal(dayTitle('2027-01-02', new Date(2027, 0, 2, 10).getTime(), EVE, 'mn', t), '2027 оны 1-р сарын 2 · Бямба');
  assert.equal(dayTitle('2026-12-31', EVE, new Date(2027, 0, 1, 9).getTime(), 'mn', t), '2026 оны 12-р сарын 31 · Пүрэв');
  inEnglish(() => {
    assert.equal(dayTitle('2026-05-15', at(15, 18), NOW, 'en', t), 'Today · Friday');
    assert.equal(dayTitle('2026-05-16', at(16, 10), NOW, 'en', t), 'Tomorrow · Saturday');
    assert.equal(dayTitle('2026-05-17', at(17, 10), NOW, 'en', t), 'May 17 · Sunday');
    assert.equal(dayTitle('2027-01-04', NEXT_YEAR, NOW, 'en', t), 'Jan 4, 2027 · Monday');
  });
});

test('a moment said whole: the day whole and the hour, never «Маргааш»', () => {
  assert.equal(wholeMoment(at(16, 10), NOW, 'mn'), '5-р сарын 16 · Бямба 10:00');
  assert.equal(wholeMoment(at(15, 18, 5), NOW, 'mn'), '5-р сарын 15 · Баасан 18:05');
  assert.equal(wholeMoment(NEXT_YEAR, NOW, 'mn'), '2027 оны 1-р сарын 4 · Даваа 10:00');
  assert.equal(wholeMoment(at(16, 10), NOW, 'en'), 'May 16 · Saturday 10:00');
});

test('a note is sent on one line: a line\'s end, with the space around it, becomes one space', () => {
  assert.equal(noteLine('Анхлан суралцаж байгаа'), 'Анхлан суралцаж байгаа');
  assert.equal(noteLine('Нэг\nХоёр'), 'Нэг Хоёр');
  assert.equal(noteLine('Нэг \r\n\r\n  Хоёр\rГурав'), 'Нэг Хоёр Гурав');
  // Space inside a line is the member's own, and stays.
  assert.equal(noteLine('Нэг  хоёр'), 'Нэг  хоёр');
  assert.equal(noteLine(''), '');
});

test('the figures of an amount typed or pasted: whole tögrög — a part of one is left out, the marks between thousands are not', () => {
  const each = (cases: [string, string][]) => { for (const [text, figures] of cases) assert.equal(amountFigures(text), figures, JSON.stringify(text)); };
  // As it is typed: its figures, a nought before them too.
  each([['450000', '450000'], ['', ''], ['0', '0'], ['080000', '080000']]);
  // Pasted with its commas, its spaces, the currency's sign or its name.
  each([
    ['1,200,000₮', '1200000'], [' 1 200 000 төг', '1200000'], ['MNT 1,500,000', '1500000'], ['₮ 10,000,000 MNT', '10000000'], ["1'200'000", '1200000'],
    ['үнэгүй', ''], ['-90000', '90000'],
  ]);
  // Figures are the ten of the number pad: another script's are not read as an amount (nor does V1 read them).
  each([['٣٤٥', ''], ['１２３', ''], ['5٠٠٠', '5']]);
  // A part of a tögrög — the one or two figures after the last dot or comma — is no part of the amount.
  each([
    ['50,000.00₮', '50000'], ['50000.5', '50000'], ['1,200,000.00', '1200000'], ['1 200 000,00 ₮', '1200000'], ['50.000,00', '50000'], ['1200,50', '1200'],
    ['-90000.50', '90000'], ['480000.00 төгрөг', '480000'], ['50,000.00.', '50000'], ['.5', ''], ['0.99', '0'], ['12,5', '12'],
    // What a field of sixteen letters leaves of «MNT 10,000,000.00»: one figure of the part.
    ['MNT 10,000,000.0', '10000000'],
  ]);
  // Three figures after a dot or a comma are thousands, and a dot or a comma with no figure after it is nothing.
  each([
    ['1.200.000', '1200000'], ['1,234', '1234'], ['12.345', '12345'], ['50.000', '50000'], ['1,00,000', '100000'], ['5000.', '5000'], ['5000,', '5000'],
    ['50,000.-', '50000'],
  ]);
  // Only what ends the amount is a part of a tögrög: a dot that figures follow further on is not.
  each([['1.50 2000', '1502000'], ['12.5.2026', '1252026']]);
  // Nothing is put in that was not typed: what is kept is the figures typed, in their order, some of them left out.
  for (const text of ['50,000.00₮', '1,999.99', '99.9', '9,99', '0.5', '1.200.000', '-90000.50', '12,5', '٣٤٥', '１２３']) {
    let from = 0;
    for (const figure of amountFigures(text)) {
      from = text.indexOf(figure, from) + 1;
      assert.ok(from > 0, `${JSON.stringify(text)} → ${amountFigures(text)}`);
    }
  }
  // V1 keeps the same of an amount written with its möngö, a coach's own price and a program's alike.
  for (const text of ['50,000.00₮', '1,200,000.00', '480000.00', '50000.4', '₮ 90,000.00', '90,000₮', ' 9 0 0 0 0 ']) {
    assert.equal(Number(amountFigures(text)), cleanProfile({ price60: text }).price60, text);
    assert.equal(Number(amountFigures(text)), cleanProgram({ title: 'x', options: [{ label: 'a', price: text }] }).options[0].price, text);
  }
});

test('the prices a coach names, or that the price is to be asked', () => {
  assert.equal(pricesLine([{ minutes: 30, price: 50000 }, { minutes: 60, price: 80000 }], t), '30 мин 50,000₮ · 60 мин 80,000₮');
  assert.equal(pricesLine([{ minutes: 60, price: 80000 }], t), '60 мин 80,000₮');
  assert.equal(pricesLine([], t), 'Үнийг дасгалжуулагчаас асууна');
  inEnglish(() => {
    assert.equal(pricesLine([{ minutes: 30, price: 50000 }], t), '30 min 50,000₮');
    assert.equal(pricesLine([], t), 'Ask the coach for the price');
  });
});

test('what a coach wrote of themselves is drawn line by line, no more than one empty line between two', () => {
  assert.equal(bioLines('PGA-ийн гишүүн.\nАнхан шатнаас.'), 'PGA-ийн гишүүн.\nАнхан шатнаас.');
  assert.equal(bioLines('  Нэг  \r\n\r\n\r\n\r\n Хоёр \rГурав\n\n'), 'Нэг\n\nХоёр\nГурав');
  // Lines of nothing but space are empty lines.
  assert.equal(bioLines('Нэг\n   \n \t \nХоёр'), 'Нэг\n\nХоёр');
  assert.equal(bioLines('\n\n'), '');
  assert.equal(bioLines(''), '');
});

// ---- What the page waits for ----

test('an address that is no key names no coach, whatever has been read', () => {
  for (const id of ['', 'a/b', 'a.b', '#x', '$x', '[x]', ' ', 'x'.repeat(200)]) {
    assert.deepEqual(state({}, {}, id), { state: 'none' }, JSON.stringify(id));
    assert.deepEqual(state(WHOLE, {}, id), { state: 'none' }, JSON.stringify(id));
  }
});

test('nothing is told until the coach\'s record and their member\'s record have answered', () => {
  assert.deepEqual(state({}), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, coach: undefined }), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, member: undefined }), { state: 'reading' });
  assert.deepEqual(state({ slots: SLOTS, programs: PROGRAMS }), { state: 'reading' });
});

test('no such coach is told as soon as the two records tell so, before their times and programs answer', () => {
  // No record among the coaches.
  assert.deepEqual(state({ coach: null, member: MEMBER }), { state: 'none' });
  // Switched off.
  assert.deepEqual(state({ coach: { ...COACH, active: false }, member: MEMBER }), { state: 'none' });
  // Switched on, and no member's record: nobody is shown them.
  assert.deepEqual(state({ coach: COACH, member: null }), { state: 'none' });
  // The same with everything read.
  assert.deepEqual(state({ ...WHOLE, coach: null }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, coach: { ...COACH, active: false } }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, member: null }), { state: 'none' });
  // A record that is no record.
  for (const coach of ['a coach', 7, true, [COACH], { active: 'true' }, { active: 1 }]) {
    assert.deepEqual(state({ ...WHOLE, coach }), { state: 'none' }, JSON.stringify(coach));
  }
});

test('a coach there is waits for their times and their programs, and is drawn once', () => {
  assert.deepEqual(state({ coach: COACH, member: MEMBER }), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, slots: undefined }), { state: 'reading' });
  assert.deepEqual(state({ ...WHOLE, programs: undefined }), { state: 'reading' });
  assert.equal(state(WHOLE).state, 'page');
});

// ---- The page ----

test('the page: who, where, for how much, what they say of themselves, their programs, their times day by day', () => {
  const page = pageOf(WHOLE);
  const { programs, days, ...head } = page;
  assert.deepEqual(head, {
    own: false, name: 'Н. Баярсайхан', initials: 'НБ', place: 'MT Bogd, driving range', prices: '30 мин 50,000₮ · 60 мин 80,000₮',
    said: 'Н. Баярсайхан, MT Bogd, driving range, 30 мин 50,000₮ · 60 мин 80,000₮',
    bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.',
  });
  // Published programs, the newest first; a row does not say whose it is again.
  assert.deepEqual(programs, [
    { key: `${BAYAR}/p_short`, coachId: BAYAR, id: 'p_short', title: 'Богино тоглолт', sub: 'Дунд шат', price: '350,000₮', thumb: null, said: 'Богино тоглолт, Дунд шат, 350,000₮' },
    { key: `${BAYAR}/p_begin`, coachId: BAYAR, id: 'p_begin', title: 'Анхан шатны багц сургалт', sub: 'Анхан шат', price: 'Эхлэх үнэ 480,000₮', thumb: PIC, said: 'Анхан шатны багц сургалт, Анхан шат, Эхлэх үнэ 480,000₮' },
    { key: `${BAYAR}/p_kids`, coachId: BAYAR, id: 'p_kids', title: 'Хүүхдийн зуны сургалт', sub: '', price: 'Үнийг дасгалжуулагчаас асууна', thumb: null, said: 'Хүүхдийн зуны сургалт, Үнийг дасгалжуулагчаас асууна' },
  ]);
  // The times still to come: what began at or before this moment is left out; one that cannot be taken says so.
  assert.deepEqual(days, [
    {
      day: '2026-05-15', title: 'Өнөөдөр · Баасан',
      times: [{ id: slotId(at(15, 18)), time: '18:00', facts: '60 мин · 80,000₮', free: true, said: 'Өнөөдөр · Баасан, 18:00, 60 мин · 80,000₮' }],
    },
    {
      day: '2026-05-16', title: 'Маргааш · Бямба',
      times: [
        { id: slotId(at(16, 10)), time: '10:00', facts: '60 мин · 80,000₮', free: true, said: 'Маргааш · Бямба, 10:00, 60 мин · 80,000₮' },
        { id: slotId(at(16, 11)), time: '11:00', facts: '60 мин · 80,000₮', free: true, said: 'Маргааш · Бямба, 11:00, 60 мин · 80,000₮' },
        { id: slotId(at(16, 12)), time: '12:00', facts: '30 мин · 50,000₮', free: true, said: 'Маргааш · Бямба, 12:00, 30 мин · 50,000₮' },
      ],
    },
    {
      day: '2026-05-18', title: '5-р сарын 18 · Даваа',
      times: [{ id: slotId(at(18, 10)), time: '10:00', facts: 'Захиалагдсан', free: false, said: '5-р сарын 18 · Даваа, 10:00, Захиалагдсан' }],
    },
    {
      day: '2026-05-20', title: '5-р сарын 20 · Лхагва',
      times: [
        { id: slotId(at(20, 9)), time: '09:00', facts: 'Захиалагдсан', free: false, said: '5-р сарын 20 · Лхагва, 09:00, Захиалагдсан' },
        // Open in the record, and across the lesson before it: not one to take.
        { id: slotId(at(20, 9, 30)), time: '09:30', facts: 'Захиалагдсан', free: false, said: '5-р сарын 20 · Лхагва, 09:30, Захиалагдсан' },
      ],
    },
    {
      // No price set for it: its length alone.
      day: '2026-05-23', title: '5-р сарын 23 · Бямба',
      times: [{ id: slotId(at(23, 10)), time: '10:00', facts: '60 мин', free: true, said: '5-р сарын 23 · Бямба, 10:00, 60 мин' }],
    },
    {
      day: '2027-01-04', title: '2027 оны 1-р сарын 4 · Даваа',
      times: [{ id: slotId(NEXT_YEAR), time: '10:00', facts: '60 мин · 80,000₮', free: true, said: '2027 оны 1-р сарын 4 · Даваа, 10:00, 60 мин · 80,000₮' }],
    },
  ]);
});

test('the page in English', () => {
  inEnglish(() => {
    const page = pageOf(WHOLE, { lang: 'en' });
    assert.equal(page.prices, '30 min 50,000₮ · 60 min 80,000₮');
    assert.equal(page.said, 'Н. Баярсайхан, MT Bogd, driving range, 30 min 50,000₮ · 60 min 80,000₮');
    assert.deepEqual(page.programs.map(p => [p.sub, p.price]), [['Intermediate', '350,000₮'], ['Beginner', 'From 480,000₮'], ['', 'Ask the coach for the price']]);
    assert.deepEqual(page.days.map(d => [d.title, d.times.map(c => c.facts)]), [
      ['Today · Friday', ['60 min · 80,000₮']],
      ['Tomorrow · Saturday', ['60 min · 80,000₮', '60 min · 80,000₮', '30 min · 50,000₮']],
      ['May 18 · Monday', ['Taken']],
      ['May 20 · Wednesday', ['Taken', 'Taken']],
      ['May 23 · Saturday', ['60 min']],
      ['Jan 4, 2027 · Monday', ['60 min · 80,000₮']],
    ]);
    assert.equal(page.days[1].times[2].said, 'Tomorrow · Saturday, 12:00, 30 min · 50,000₮');
  });
});

test('the coach\'s own page is theirs: the same times, and told as their own', () => {
  const own = pageOf(WHOLE, { memberId: BAYAR });
  assert.equal(own.own, true);
  const { own: _, ...rest } = own;
  const { own: __, ...other } = pageOf(WHOLE);
  assert.deepEqual(rest, other);
});

test('times and programs that answered with nothing have answered: a page with none of either', () => {
  const page = pageOf({ ...WHOLE, slots: null, programs: null });
  assert.deepEqual(page.days, []);
  assert.deepEqual(page.programs, []);
  assert.equal(page.name, 'Н. Баярсайхан');
});

test('a coach who names no place and no price: the price is to be asked, and nothing is said of the place', () => {
  const page = pageOf({ ...WHOLE, coach: { active: true } });
  assert.deepEqual([page.place, page.prices, page.said, page.bio], ['', 'Үнийг дасгалжуулагчаас асууна', 'Н. Баярсайхан, Үнийг дасгалжуулагчаас асууна', '']);
});

test('a coach whose record has no name to show is «—»', () => {
  const page = pageOf({ ...WHOLE, member: { id: BAYAR } });
  assert.deepEqual([page.name, page.initials], ['—', '?']);
  assert.equal(page.said, '—, MT Bogd, driving range, 30 мин 50,000₮ · 60 мин 80,000₮');
  const nick = pageOf({ ...WHOLE, member: { id: BAYAR, username: 'bayaraa' } });
  assert.deepEqual([nick.name, nick.initials], ['bayaraa', 'B']);
});

test('what they wrote of themselves is cut to what the database holds, and drawn line by line', () => {
  const long = pageOf({ ...WHOLE, coach: { ...COACH, bio: `  Нэг \n\n\n\n Хоёр ${'я'.repeat(700)}` } });
  assert.ok(long.bio.startsWith('Нэг\n\nХоёр яя'));
  assert.ok(long.bio.length <= 600);
  // What is no word is nothing.
  for (const bio of [7, null, ['a'], { a: 1 }, true]) assert.equal(pageOf({ ...WHOLE, coach: { ...COACH, bio } }).bio, '', JSON.stringify(bio));
});

test('wrong records: what is no list of times or of programs is none, and a time or a program that cannot be read is left out', () => {
  for (const wrong of ['times', 7, true, [1, 2]]) {
    const page = pageOf({ ...WHOLE, slots: wrong, programs: wrong });
    assert.deepEqual([page.days, page.programs], [[], []], JSON.stringify(wrong));
  }
  const page = pageOf({
    ...WHOLE,
    slots: {
      ...SLOTS,
      s_word: 'a time', s_nostart: { minutes: 60, status: 'open', price: 1 }, s_never: { start: NaN, minutes: 60, status: 'open' },
      'not/a key': { start: at(19, 10), minutes: 60, status: 'open', price: 1 },
    },
    programs: { ...PROGRAMS, p_word: 'a program', p_untitled: program(''), p_number: 7 },
  });
  assert.deepEqual(page.days.map(d => d.day), ['2026-05-15', '2026-05-16', '2026-05-18', '2026-05-20', '2026-05-23', '2027-01-04']);
  assert.deepEqual(page.programs.map(p => p.id), ['p_short', 'p_begin', 'p_kids']);
});

test('what was read is not changed', () => {
  // WHOLE is frozen through and through: a change would have thrown.
  assert.doesNotThrow(() => pageOf(WHOLE));
  assert.doesNotThrow(() => pageOf(WHOLE, { memberId: BAYAR, lang: 'en' }));
});
