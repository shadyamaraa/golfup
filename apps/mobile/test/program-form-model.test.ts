import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_OPTIONS, PEOPLE_MAX, cleanProgram } from '@ubgolf/core/coaching-programs';
import { saveProgram } from '@ubgolf/core/program-form';
import {
  PRICE_FIGURES, STEPS, STEP_TITLE, TYPED_MOST, addRow, formOpening, formTrouble, inputOf, isChanged, isCoachNow, levelChoices, mostRowsLine, openDraft,
  peopleRows, pickTrouble, posterOf, posterShown, quickNames, quickRow, readStored, removeRow, reviewOf, roomForRow, saveLacks, savedLine,
  stepLacks, withLabel, withLevel, withPeople, withPicked, withPrice, withSummary, withTitle, withoutPoster,
  type Draft, type FormWhy, type Row, type Stored,
} from '../src/coaching/program-form-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

const NOW = new Date(2026, 4, 15, 13, 30).getTime();
const BAYAR = 'u_1770000000001_bayar1';
const COACH = { active: true, bio: 'PGA-ийн гишүүн.', place: 'MT Bogd', price30: 50000, price60: 80000 };
const WHOLE = `data:image/webp;base64,${'A'.repeat(400)}`;
const SMALL = `data:image/webp;base64,${'A'.repeat(40)}`;
const OLD_SMALL = `data:image/jpeg;base64,${'B'.repeat(40)}`;
const OLD_WHOLE = `data:image/jpeg;base64,${'B'.repeat(400)}`;
const PROGRAM = {
  title: 'Анхан шатны багц сургалт', level: 'beginner', summary: 'Гольфийн анхан шат.\nДөрвөн долоо хоног.', people: 2, thumb: OLD_SMALL, hasPoster: true,
  active: true, createdAt: NOW - 5000, updatedAt: NOW - 1000,
  options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }, { label: 'Туршилтын хичээл', price: 0 }],
};
const STORED: Stored = {
  title: 'Анхан шатны багц сургалт', level: 'beginner', summary: 'Гольфийн анхан шат.\nДөрвөн долоо хоног.', people: 2, thumb: OLD_SMALL, hasPoster: true,
  active: true, createdAt: NOW - 5000,
  options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }, { label: 'Туршилтын хичээл', price: 0 }],
};
const PLAIN: Stored = { title: 'Хүүхдийн сургалт', level: 'all', summary: '', people: 1, thumb: null, hasPoster: false, active: false, createdAt: 1, options: [{ label: '1 сар', price: 300000 }] };
const NEW: Draft = { title: '', level: 'all', summary: '', rows: [{ label: '', price: '' }], people: 1, poster: { kind: 'keep' } };
const OPENED: Draft = {
  title: 'Анхан шатны багц сургалт', level: 'beginner', summary: 'Гольфийн анхан шат.\nДөрвөн долоо хоног.', people: 2, poster: { kind: 'keep' },
  rows: [{ label: '10 хичээл', price: '1200000' }, { label: '4 хичээл', price: '480000' }, { label: 'Туршилтын хичээл', price: '' }],
};
const deepFreeze = <X>(v: X): X => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
[COACH, PROGRAM, STORED, PLAIN, NEW, OPENED].forEach(deepFreeze);

/** A draft with `n` rows, each named and priced. */
const rowsOf = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ label: `Багц ${i + 1}`, price: String((i + 1) * 1000) }));

test('only a coach taking bookings has the form', () => {
  assert.equal(isCoachNow(COACH, BAYAR), true);
  for (const coach of [null, undefined, 'coach', {}, { ...COACH, active: false }, { ...COACH, active: 'true' }, { ...COACH, active: 1 }]) {
    assert.equal(isCoachNow(coach, BAYAR), false, JSON.stringify(coach));
  }
  assert.equal(isCoachNow(COACH, 'a/b'), false, 'a key that cannot stand in an address');
  assert.equal(isCoachNow(COACH, ''), false);
});

test('the program the form opens on, read soundly; nothing where there is none', () => {
  assert.deepEqual(readStored(PROGRAM, BAYAR, 'p_begin'), STORED);
  for (const none of [null, undefined, 'program', {}, { title: '' }, { title: 5 }]) assert.equal(readStored(none, BAYAR, 'p_begin'), null, JSON.stringify(none));
  assert.equal(readStored(PROGRAM, BAYAR, 'a/b'), null);
  assert.equal(readStored(PROGRAM, 'a.b', 'p_begin'), null);
  // What it should not hold is read as far as it can be: an amount written as a word of figures is that amount.
  const odd = readStored({ title: '  Нэр  ', level: 'expert', summary: 7, options: { 0: { label: 'A', price: '5' }, 1: { label: 'B', price: -3 }, x: 'no' }, people: 99, hasPoster: 'yes', thumb: 5, active: 1 }, BAYAR, 'p_x');
  assert.deepEqual(odd, {
    title: 'Нэр', level: 'all', summary: '', options: [{ label: 'A', price: 5 }, { label: 'B', price: 0 }], people: 1, hasPoster: false, thumb: null, active: false, createdAt: 0,
  });
});

test('the form opens on what the program says, a new one on nothing but a row to begin in', () => {
  assert.deepEqual(openDraft(null), NEW);
  assert.deepEqual(openDraft(STORED), OPENED);
  assert.deepEqual(openDraft(PLAIN), { title: 'Хүүхдийн сургалт', level: 'all', summary: '', rows: [{ label: '1 сар', price: '300000' }], people: 1, poster: { kind: 'keep' } });
  // A program with no price that has a name: a row to type the first in.
  assert.deepEqual(openDraft({ ...PLAIN, options: [] }).rows, [{ label: '', price: '' }]);
  // Each opening is the caller's own: typing into one changes no other.
  assert.notEqual(openDraft(null).rows, openDraft(null).rows);
  assert.notEqual(openDraft(null).rows[0], openDraft(null).rows[0]);
});

test('what the form opens on: nothing for one who is no coach, nothing for a program that is not there, a new one on nothing', () => {
  assert.deepEqual(formOpening({ coach: COACH, program: PROGRAM }, BAYAR, 'p_begin', false), { kind: 'open', stored: STORED, draft: OPENED });
  assert.deepEqual(formOpening({ coach: COACH, program: null }, BAYAR, 'pnew01', true), { kind: 'open', stored: null, draft: NEW });
  // A new program opens on nothing, whatever is kept at its place.
  assert.deepEqual(formOpening({ coach: COACH, program: PROGRAM }, BAYAR, 'pnew01', true), { kind: 'open', stored: null, draft: NEW });
  for (const program of [null, undefined, {}, 'x', { title: '' }]) {
    assert.deepEqual(formOpening({ coach: COACH, program }, BAYAR, 'p_begin', false), { kind: 'missing' }, JSON.stringify(program));
  }
  assert.deepEqual(formOpening({ coach: COACH, program: PROGRAM }, BAYAR, 'a/b', false), { kind: 'missing' });
  // One who is no coach taking bookings has no form, for a new program or for one of their own.
  for (const coach of [null, undefined, {}, { ...COACH, active: false }]) {
    assert.deepEqual(formOpening({ coach, program: PROGRAM }, BAYAR, 'p_begin', false), { kind: 'none' });
    assert.deepEqual(formOpening({ coach, program: null }, BAYAR, 'pnew01', true), { kind: 'none' });
  }
});

test('the name stays on one line and the words keep theirs, each to its length and no letter cut in two', () => {
  assert.equal(withTitle(NEW, 'Зуны сургалт').title, 'Зуны сургалт');
  assert.equal(withTitle(NEW, 'Зуны \r\n сургалт').title, 'Зуны сургалт');
  assert.equal(withTitle(NEW, 'Зуны ').title, 'Зуны ', 'a space typed at the end stays while the next word is typed');
  assert.equal(withTitle(NEW, 'а'.repeat(200)).title.length, TYPED_MOST.title);
  assert.equal(withTitle(NEW, `${'а'.repeat(79)}😀`).title, 'а'.repeat(79));
  assert.equal(withSummary(NEW, 'Нэг\n\nХоёр').summary, 'Нэг\n\nХоёр');
  assert.equal(withSummary(NEW, 'б'.repeat(1500)).summary.length, TYPED_MOST.summary);
  assert.equal(withSummary(NEW, `${'б'.repeat(999)}😀`).summary, 'б'.repeat(999));
  assert.deepEqual([TYPED_MOST.title, TYPED_MOST.summary, TYPED_MOST.label, TYPED_MOST.price], [80, 1000, 40, 18]);
  // Nothing else of the form is touched, and the form handed in is not changed.
  assert.deepEqual(withTitle(OPENED, 'Шинэ'), { ...OPENED, title: 'Шинэ' });
  assert.deepEqual(withSummary(OPENED, 'Шинэ'), { ...OPENED, summary: 'Шинэ' });
});

test('a level is one of the four and the people on a fee from one to ten; anything else leaves the form as it was', () => {
  for (const level of ['all', 'beginner', 'intermediate', 'advanced']) assert.equal(withLevel(NEW, level).level, level);
  for (const level of ['expert', '', 'ALL', 'toString']) assert.equal(withLevel(OPENED, level), OPENED);
  for (let n = 1; n <= PEOPLE_MAX; n += 1) assert.equal(withPeople(NEW, n).people, n);
  for (const n of [0, 11, -1, 2.5, NaN, Infinity]) assert.equal(withPeople(OPENED, n), OPENED);
  assert.equal(PEOPLE_MAX, 10);
});

test('a price\'s name stays on one line; its amount keeps its figures in whole tögrög, nine of them at most', () => {
  const three = { ...NEW, rows: rowsOf(3) };
  assert.deepEqual(withLabel(three, 1, '5 хичээл').rows, [three.rows[0], { label: '5 хичээл', price: '2000' }, three.rows[2]]);
  assert.equal(withLabel(three, 0, 'Туршилтын\nхичээл').rows[0].label, 'Туршилтын хичээл');
  assert.equal(withLabel(three, 0, 'в'.repeat(90)).rows[0].label.length, TYPED_MOST.label);
  assert.equal(withLabel(three, 0, `${'в'.repeat(39)}😀`).rows[0].label, 'в'.repeat(39));
  assert.deepEqual(withPrice(three, 2, '450000').rows, [three.rows[0], three.rows[1], { label: 'Багц 3', price: '450000' }]);
  assert.equal(withPrice(three, 0, '1,200,000₮').rows[0].price, '1200000');
  assert.equal(withPrice(three, 0, ' 1 200 000 төг').rows[0].price, '1200000');
  assert.equal(withPrice(three, 0, '1.200.000').rows[0].price, '1200000', 'dots between the thousands are no part of the amount');
  // A part of a tögrög pasted with the amount is left out: fifty thousand, as V1 keeps it, and not five million.
  assert.equal(withPrice(three, 0, '50,000.00₮').rows[0].price, '50000');
  assert.equal(withPrice(three, 0, '1 200 000,00 ₮').rows[0].price, '1200000');
  assert.equal(withPrice(three, 0, '1200.5').rows[0].price, '1200');
  assert.equal(withPrice(three, 0, '100,000,000.00 MNT').rows[0].price, '100000000');
  assert.ok('100,000,000.00 MNT'.length <= TYPED_MOST.price, 'the largest price, pasted with its möngö and the currency\'s name, fits its field');
  for (const pasted of ['50,000.00₮', '1,200,000.00', '480000.00']) {
    assert.equal(Number(withPrice(three, 0, pasted).rows[0].price), cleanProgram({ title: 'x', options: [{ label: 'a', price: pasted }] }).options[0].price, pasted);
  }
  assert.equal(withPrice(three, 0, 'үнэгүй').rows[0].price, '');
  assert.equal(withPrice(three, 0, '').rows[0].price, '');
  assert.equal(withPrice(three, 0, '1234567890123').rows[0].price, '123456789');
  assert.equal(PRICE_FIGURES, 9);
  // The largest amount kept has nine figures, and a larger one typed is kept as that.
  assert.equal(cleanProgram({ title: 'x', options: [{ label: 'a', price: '999999999' }] }).options[0].price, 100000000);
  // A row that is not there is not written to.
  for (const at of [-1, 3, 99, 1.5, NaN]) {
    assert.equal(withLabel(three, at, 'x'), three);
    assert.equal(withPrice(three, at, '5'), three);
  }
  assert.deepEqual(three.rows, rowsOf(3), 'the form handed in is not changed');
});

/** V1's own lines for a name pressed and for «+ Мөр нэмэх» (src/coaching-program-page.js), on a copy. */
function v1Add(rows: Row[], label: string): { rows: Row[]; at: number; field: 'price' | 'label' } {
  const options = rows.map(r => ({ ...r }));
  const empty = options.find(o => !String(o.label).trim() && !String(o.price).trim());
  if (empty && label) empty.label = label;
  else if (options.length < MAX_OPTIONS) options.push({ label, price: '' });
  return { rows: options, at: empty && label ? options.indexOf(empty) : options.length - 1, field: label ? 'price' : 'label' };
}

test('a name pressed fills the first row with nothing in it, else adds a row: V1\'s rule, row for row', () => {
  const cases: Row[][] = [
    [{ label: '', price: '' }],
    [{ label: '10 хичээл', price: '1200000' }],
    [{ label: '10 хичээл', price: '' }, { label: '', price: '' }, { label: '', price: '' }],
    [{ label: '', price: '5000' }, { label: ' ', price: ' ' }],
    [{ label: '', price: '5000' }],
    rowsOf(5),
    [...rowsOf(4), { label: '', price: '' }],
  ];
  for (const rows of cases) {
    const draft = deepFreeze({ ...NEW, rows });
    const v1 = v1Add(rows, '5 хичээл');
    const mine = quickRow(draft, '5 хичээл');
    assert.deepEqual(mine.draft.rows, v1.rows, JSON.stringify(rows));
    assert.equal(mine.at, v1.at, JSON.stringify(rows));
    const blank = v1Add(rows, '');
    const added = addRow(draft);
    assert.deepEqual(added.draft.rows, blank.rows, JSON.stringify(rows));
    assert.equal(added.at, blank.at, JSON.stringify(rows));
  }
});

test('six rows are the most: nothing is added past them, though a name still fills a row with nothing in it', () => {
  const full = deepFreeze({ ...NEW, rows: rowsOf(MAX_OPTIONS) });
  assert.equal(roomForRow(full), false);
  assert.deepEqual(quickRow(full, '1 сар'), { draft: full, at: -1 });
  assert.deepEqual(addRow(full), { draft: full, at: -1 });
  const gap = deepFreeze({ ...NEW, rows: [...rowsOf(5), { label: '', price: '' }] });
  assert.equal(roomForRow(gap), false);
  const filled = quickRow(gap, '1 сар');
  assert.equal(filled.at, 5);
  assert.deepEqual(filled.draft.rows[5], { label: '1 сар', price: '' });
  assert.equal(roomForRow({ ...NEW, rows: rowsOf(5) }), true);
  // A name that is none does nothing; a long one is held to a name's length.
  assert.deepEqual(quickRow(NEW, '   '), { draft: NEW, at: -1 });
  assert.equal(quickRow(NEW, 'г'.repeat(60)).draft.rows[0].label.length, 40);
  assert.equal(MAX_OPTIONS, 6);
});

test('a row taken out; the last one to go leaves a row with nothing in it', () => {
  const three = deepFreeze({ ...NEW, rows: rowsOf(3) });
  assert.deepEqual(removeRow(three, 1).rows, [three.rows[0], three.rows[2]]);
  assert.deepEqual(removeRow(three, 0).rows, [three.rows[1], three.rows[2]]);
  assert.deepEqual(removeRow({ ...NEW, rows: rowsOf(1) }, 0).rows, [{ label: '', price: '' }]);
  for (const at of [-1, 3, 99, 1.5, NaN]) assert.equal(removeRow(three, at), three);
});

test('the names a press offers are V1\'s, in both languages', () => {
  setLang('mn');
  assert.deepEqual(quickNames(t), ['Туршилтын хичээл', '3 хичээл', '5 хичээл', '10 хичээл', '1 сар']);
  assert.equal(mostRowsLine(t), 'Дээд тал нь 6 мөр.');
  setLang('en');
  assert.deepEqual(quickNames(t), ['Trial lesson', '3 lessons', '5 lessons', '10 lessons', '1 month']);
  assert.equal(mostRowsLine(t), 'At most 6 rows.');
  setLang('mn');
});

test('a picture picked is the poster; taken away, a program that had one loses it and one that had none is left as it is', () => {
  const picked = withPicked(OPENED, { whole: WHOLE, small: SMALL });
  assert.deepEqual(picked, { ...OPENED, poster: { kind: 'new', whole: WHOLE, small: SMALL } });
  assert.deepEqual(posterOf(picked), { whole: WHOLE, small: SMALL });
  // V1: `poster: d.existing?.hasPoster ? null : undefined`.
  assert.deepEqual(withoutPoster(picked, STORED).poster, { kind: 'none' });
  assert.equal(posterOf(withoutPoster(picked, STORED)), null);
  assert.deepEqual(withoutPoster(OPENED, STORED).poster, { kind: 'none' });
  assert.deepEqual(withoutPoster(withPicked(NEW, { whole: WHOLE, small: SMALL }), null).poster, { kind: 'keep' });
  assert.deepEqual(withoutPoster(withPicked(openDraft(PLAIN), { whole: WHOLE, small: SMALL }), PLAIN).poster, { kind: 'keep' });
  assert.equal(posterOf(NEW), undefined);
  assert.equal(posterOf(OPENED), undefined);
});

test('what the form shows of the poster: the picked one, the program\'s own with its small picture until it is read, or none', () => {
  // A new program, and one with no poster: nothing, and «Зураг сонгох».
  assert.deepEqual(posterShown(NEW, null, undefined), { has: false, picture: null, unread: false });
  assert.deepEqual(posterShown(openDraft(PLAIN), PLAIN, undefined), { has: false, picture: null, unread: false });
  // The program's own: on its way, read, and one that could not be read.
  assert.deepEqual(posterShown(OPENED, STORED, undefined), { has: true, picture: { whole: null, small: OLD_SMALL, coming: true }, unread: false });
  assert.deepEqual(posterShown(OPENED, STORED, OLD_WHOLE), { has: true, picture: { whole: OLD_WHOLE, small: OLD_SMALL, coming: false }, unread: false });
  assert.deepEqual(posterShown(OPENED, STORED, null), { has: true, picture: { whole: null, small: OLD_SMALL, coming: false }, unread: false });
  // No small picture to stand in: a box that waits, then the poster.
  const bare = { ...STORED, thumb: null };
  assert.deepEqual(posterShown(OPENED, bare, undefined), { has: true, picture: { whole: null, small: null, coming: true }, unread: false });
  assert.deepEqual(posterShown(OPENED, bare, OLD_WHOLE).picture, { whole: OLD_WHOLE, small: null, coming: false });
  // A poster nothing of which can be drawn is still a poster: it can be changed, and taken away.
  assert.deepEqual(posterShown(OPENED, bare, null), { has: true, picture: null, unread: true });
  assert.deepEqual(posterShown(OPENED, { ...STORED, thumb: 'data:text/html;base64,AAAA' }, 'data:image/svg+xml;base64,AAAA'), { has: true, picture: null, unread: true });
  assert.deepEqual(posterShown(OPENED, bare, 5), { has: true, picture: null, unread: true });
  // A picked one is drawn at once, whatever the program had.
  const picked = withPicked(OPENED, { whole: WHOLE, small: SMALL });
  assert.deepEqual(posterShown(picked, STORED, undefined), { has: true, picture: { whole: WHOLE, small: SMALL, coming: false }, unread: false });
  assert.deepEqual(posterShown(withPicked(NEW, { whole: WHOLE, small: SMALL }), null, undefined).has, true);
  // Taken away: none, though the program still has its own until the save.
  assert.deepEqual(posterShown(withoutPoster(OPENED, STORED), STORED, OLD_WHOLE), { has: false, picture: null, unread: false });
});

test('whether the form holds anything other than what it opened on', () => {
  assert.equal(isChanged(null, NEW), false);
  assert.equal(isChanged(STORED, OPENED), false);
  assert.equal(isChanged(null, withTitle(NEW, 'а')), true);
  assert.equal(isChanged(null, withTitle(withTitle(NEW, 'а'), '')), false, 'typed and rubbed out again');
  assert.equal(isChanged(null, withLevel(NEW, 'advanced')), true);
  assert.equal(isChanged(null, withPeople(NEW, 2)), true);
  assert.equal(isChanged(null, withSummary(NEW, ' ')), true);
  assert.equal(isChanged(null, withPrice(NEW, 0, '5')), true);
  assert.equal(isChanged(null, addRow(NEW).draft), true);
  assert.equal(isChanged(null, removeRow(addRow(NEW).draft, 1)), false);
  assert.equal(isChanged(null, withPicked(NEW, { whole: WHOLE, small: SMALL })), true);
  // Picked and taken away again on a program that had none: as it opened.
  assert.equal(isChanged(null, withoutPoster(withPicked(NEW, { whole: WHOLE, small: SMALL }), null)), false);
  assert.equal(isChanged(STORED, withoutPoster(OPENED, STORED)), true);
  assert.equal(isChanged(STORED, withLabel(OPENED, 2, 'Туршилт')), true);
  assert.equal(isChanged(STORED, removeRow(OPENED, 0)), true);
  assert.equal(isChanged(STORED, withPrice(OPENED, 2, '0')), true, 'a nought typed where no amount was');
  assert.equal(isChanged(STORED, withLabel(withLabel(OPENED, 1, 'x'), 1, '4 хичээл')), false);
  // The order a form's parts were put together in is no change.
  assert.equal(isChanged(STORED, { poster: OPENED.poster, people: 2, rows: OPENED.rows, summary: OPENED.summary, level: 'beginner', title: OPENED.title }), false);
  assert.equal(isChanged(PLAIN, openDraft(PLAIN)), false);
});

test('a step is not left without what V1 asks of it: a name on the second, a price with a name on the third', () => {
  const named = withTitle(NEW, 'Зуны сургалт');
  const priced = withLabel(named, 0, '1 сар');
  assert.equal(stepLacks(NEW, 1), null);
  assert.equal(stepLacks(NEW, 2), 'title');
  assert.equal(stepLacks(withTitle(NEW, '   '), 2), 'title');
  assert.equal(stepLacks(named, 2), null);
  assert.equal(stepLacks(named, 3), 'options');
  assert.equal(stepLacks(withPrice(named, 0, '5000'), 3), 'options', 'an amount with no name is no price');
  assert.equal(stepLacks(withLabel(named, 0, '   '), 3), 'options');
  assert.equal(stepLacks(priced, 3), null);
  assert.equal(stepLacks(NEW, 4), null);
  // A save lacks the same, and says on which step it is typed.
  assert.deepEqual(saveLacks(NEW), { why: 'title', step: 2 });
  assert.deepEqual(saveLacks(named), { why: 'options', step: 3 });
  assert.deepEqual(saveLacks(withLabel(NEW, 0, '1 сар')), { why: 'title', step: 2 });
  assert.equal(saveLacks(priced), null);
  assert.equal(saveLacks(OPENED), null);
  assert.deepEqual(STEPS, [1, 2, 3, 4]);
});

test('the steps are named as V1 names them, in both languages', () => {
  setLang('mn');
  assert.deepEqual(STEPS.map(n => t(STEP_TITLE[n])), ['Зурагт хуудас', 'Тухай', 'Үнэ', 'Нийтлэх']);
  assert.deepEqual(levelChoices(OPENED, t), [
    { value: 'all', label: 'Бүх түвшин', on: false }, { value: 'beginner', label: 'Анхан шат', on: true },
    { value: 'intermediate', label: 'Дунд шат', on: false }, { value: 'advanced', label: 'Ахисан шат', on: false },
  ]);
  setLang('en');
  assert.deepEqual(STEPS.map(n => t(STEP_TITLE[n])), ['Poster', 'About', 'Prices', 'Publish']);
  assert.deepEqual(levelChoices(NEW, t).map(c => [c.label, c.on]), [['All levels', true], ['Beginner', false], ['Intermediate', false], ['Advanced', false]]);
  setLang('mn');
  const rows = peopleRows(OPENED);
  assert.deepEqual(rows.map(r => r.value), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(rows.map(r => r.label), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  assert.deepEqual(rows.filter(r => r.on).map(r => r.value), [2]);
});

test('the last step reads the program back as it would be kept', () => {
  setLang('mn');
  assert.deepEqual(reviewOf(OPENED, t), {
    title: 'Анхан шатны багц сургалт', level: 'Анхан шат', summary: 'Гольфийн анхан шат.\nДөрвөн долоо хоног.',
    prices: [
      { key: '0', label: '10 хичээл', price: '1,200,000₮', askable: true, said: '10 хичээл, 1,200,000₮', shown: { key: '0', label: '10 хичээл', price: 1200000 } },
      { key: '1', label: '4 хичээл', price: '480,000₮', askable: true, said: '4 хичээл, 480,000₮', shown: { key: '1', label: '4 хичээл', price: 480000 } },
      { key: '2', label: 'Туршилтын хичээл', price: 'Тохирно', askable: true, said: 'Туршилтын хичээл, Тохирно', shown: { key: '2', label: 'Туршилтын хичээл', price: 0 } },
    ],
    people: 'Нэг төлбөрөөр 2 хүртэл хүн хамт суралцана.',
    said: 'Анхан шатны багц сургалт, Анхан шат',
  });
  // Nothing typed yet: a dash for the name, and no price.
  assert.deepEqual(reviewOf(NEW, t), { title: '—', level: '', summary: '', prices: [], people: '', said: '—' });
  // What is typed is read back as it is kept: the space around it gone, a row with no name left out, the amount whole and no larger than may be.
  const typed: Draft = {
    title: '  Зуны сургалт  ', level: 'all', summary: '\n  Өдөр бүр.  \n\n\n\nХоёр цаг.\n', people: 1, poster: { kind: 'keep' },
    rows: [{ label: '', price: '5000' }, { label: '  1 сар  ', price: '999999999' }, { label: 'Туршилт', price: '000' }],
  };
  const read = reviewOf(typed, t);
  assert.equal(read.title, 'Зуны сургалт');
  assert.equal(read.summary, 'Өдөр бүр.\n\nХоёр цаг.');
  assert.deepEqual(read.prices.map(p => [p.label, p.price]), [['1 сар', '100,000,000₮'], ['Туршилт', 'Тохирно']]);
  setLang('en');
  assert.equal(reviewOf(OPENED, t).level, 'Beginner');
  assert.equal(reviewOf(OPENED, t).people, 'One fee covers up to 2 people learning together.');
  assert.equal(reviewOf(OPENED, t).prices[2].price, 'Ask');
  setLang('mn');
});

/** A database that keeps what it is sent. */
function memory() {
  const writes: Record<string, unknown>[] = [];
  return { writes, io: { write: async (w: Record<string, unknown>) => { writes.push(w); } } };
}

test('what the last step reads back is what a save writes', async () => {
  setLang('mn');
  const drafts: { draft: Draft; stored: Stored | null; program: unknown; id: string; fresh: boolean }[] = [
    { draft: withPicked(withPrice(withLabel(withTitle(NEW, 'Зуны сургалт'), 0, '1 сар'), 0, '300000'), { whole: WHOLE, small: SMALL }), stored: null, program: null, id: 'pnew01', fresh: true },
    { draft: OPENED, stored: STORED, program: PROGRAM, id: 'p_begin', fresh: false },
    { draft: withoutPoster(withPeople(withLevel(OPENED, 'advanced'), 4), STORED), stored: STORED, program: PROGRAM, id: 'p_begin', fresh: false },
    { draft: { ...OPENED, rows: [...OPENED.rows, { label: '', price: '70000' }, { label: ' Сар ', price: '1,5' }] }, stored: STORED, program: PROGRAM, id: 'p_begin', fresh: false },
  ];
  for (const { draft, program, id, fresh } of drafts) {
    const db = memory();
    const out = await saveProgram({ io: db.io, coach: COACH, coachId: BAYAR, program, programId: id, fresh, input: inputOf(draft), poster: posterOf(draft), show: true, now: NOW });
    assert.deepEqual(out, { ok: true, active: true, title: reviewOf(draft, t).title });
    const kept = db.writes[0][`coachPrograms/${BAYAR}/${id}`] as { title: string; summary: string; options: { label: string; price: number }[]; people: number; hasPoster: boolean; thumb?: string };
    const read = reviewOf(draft, t);
    assert.equal(kept.title, read.title);
    assert.equal(kept.summary.split('\n').map(l => l.trim()).join('\n'), read.summary);
    assert.deepEqual(kept.options, read.prices.map(p => ({ label: p.shown.label, price: p.shown.price })));
    assert.equal(kept.people > 1, read.people !== '');
    // The poster, as the form showed it would be.
    const shown = posterShown(draft, fresh ? null : STORED, OLD_WHOLE);
    assert.equal(kept.hasPoster, shown.has);
    const poster = db.writes[0][`coachPosters/${BAYAR}/${id}`];
    if (draft.poster.kind === 'new') assert.deepEqual([poster, kept.thumb], [WHOLE, SMALL]);
    if (draft.poster.kind === 'none') assert.deepEqual([poster, 'thumb' in kept], [null, false]);
    if (draft.poster.kind === 'keep') assert.equal(`coachPosters/${BAYAR}/${id}` in db.writes[0], false);
  }
});

test('why a program was not saved, why a picture was not taken and what a save is told as, in both languages', () => {
  const whys: FormWhy[] = ['not', 'gone', 'title', 'options', 'picture', 'refused', 'offline', 'busy'];
  setLang('mn');
  assert.deepEqual(whys.map(why => formTrouble(why, t)), [
    'Та дасгалжуулагчаар бүртгэгдээгүй байна. Админд хандана уу.', 'Энэ сургалт аль хэдийн устгагдсан байна.', 'Сургалтын нэрээ оруулна уу',
    'Дор хаяж нэг багц оруулна уу', 'Зургийг уншиж чадсангүй. Өөр зураг сонгоно уу', 'Хадгалж чадсангүй',
    'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.', 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.',
  ]);
  assert.deepEqual([pickTrouble('big', t), pickTrouble('bad', t)], ['Зураг хэт том байна. Жижигрүүлээд дахин оруулна уу', 'Зургийг уншиж чадсангүй. Өөр зураг сонгоно уу']);
  assert.deepEqual([savedLine(true, t), savedLine(false, t)], ['Нийтлэгдлээ', 'Хадгалагдлаа — гишүүдэд харагдахгүй']);
  setLang('en');
  assert.deepEqual(whys.map(why => formTrouble(why, t)), [
    'You are not registered as a coach. Ask an admin.', 'This program has already been deleted.', 'Enter the program\'s name',
    'Add at least one package', 'Could not read the picture. Choose another', 'Could not save',
    'No internet connection. Check it and try again.', 'The last change is not finished yet. Wait a moment and try again.',
  ]);
  assert.deepEqual([pickTrouble('big', t), pickTrouble('bad', t)], ['The picture is too large. Make it smaller and try again', 'Could not read the picture. Choose another']);
  assert.deepEqual([savedLine(true, t), savedLine(false, t)], ['Published', 'Saved — members cannot see it']);
  setLang('mn');
});
