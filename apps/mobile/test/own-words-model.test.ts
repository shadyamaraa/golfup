import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRICE_FIGURES, TYPED_MOST, isChanged, openForm, readWords, withChange, wordsOf, wordsTrouble, type Words, type WordsForm, type WordsWhy,
} from '../src/coaching/own-words-model.ts';
import { cleanProfile } from '@ubgolf/core/coaching';
import { setLang, t } from '../src/i18n/index.ts';

const NOW = new Date(2026, 4, 15, 13, 30).getTime();
const BAYAR = 'u_1770000000001_bayar1';
const COACH = { active: true, bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', price30: 50000, price60: 80000, approvedBy: 'admin_uid', approvedAt: 1 };
Object.freeze(COACH);
const BASE: Words = { bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', price30: 50000, price60: 80000 };
const FORM: WordsForm = { bio: 'PGA-ийн гишүүн.\nАнхан шатнаас.', place: 'MT Bogd, driving range', price60: '80000', price30: '50000' };
Object.freeze(BASE);
Object.freeze(FORM);

test('what the record says of a coach, read soundly; nothing for a member who is none', () => {
  assert.deepEqual(readWords(COACH, BAYAR, NOW), BASE);
  assert.deepEqual(readWords({ active: true }, BAYAR, NOW), { bio: '', place: '', price30: 0, price60: 0 });
  // What is no word is none, and what is no amount is no price.
  assert.deepEqual(readWords({ active: true, bio: 5, place: ['MT Bogd'], price30: '50,000', price60: -1 }, BAYAR, NOW), { bio: '', place: '', price30: 0, price60: 0 });
  assert.deepEqual(readWords({ active: true, bio: '  Сайн уу  ', place: '  Sky  ', price60: 80000.4 }, BAYAR, NOW), { bio: 'Сайн уу', place: 'Sky', price30: 0, price60: 80000 });
  assert.equal(readWords(null, BAYAR, NOW), null);
  assert.equal(readWords({ ...COACH, active: false }, BAYAR, NOW), null);
  assert.equal(readWords({ ...COACH, active: 'true' }, BAYAR, NOW), null);
  assert.equal(readWords('coach', BAYAR, NOW), null);
  assert.equal(readWords(COACH, 'a.b', NOW), null, 'a key that cannot stand in an address');
  // The record handed in is not changed, and what is handed back is the caller's own.
  const one = readWords(COACH, BAYAR, NOW);
  const two = readWords(COACH, BAYAR, NOW);
  assert.notEqual(one, two);
});

test('the form opens on the record: its words as they are kept, a price in figures, none for none', () => {
  assert.deepEqual(openForm(BASE), FORM);
  assert.deepEqual(openForm({ bio: '', place: '', price30: 0, price60: 0 }), { bio: '', place: '', price60: '', price30: '' });
  assert.deepEqual(openForm({ ...BASE, price30: 0 }).price30, '');
  assert.deepEqual(openForm({ ...BASE, price60: 10000000 }).price60, '10000000');
});

test('a field typed into: a price keeps its figures, the place its one line, and each its length', () => {
  assert.deepEqual(withChange(FORM, {}), FORM);
  assert.deepEqual(withChange(FORM, { bio: 'Шинэ' }), { ...FORM, bio: 'Шинэ' });
  assert.equal(FORM.bio, 'PGA-ийн гишүүн.\nАнхан шатнаас.', 'the form handed in is not changed');
  // A price: figures only, however it is typed or pasted, and eight of them at most.
  assert.equal(withChange(FORM, { price60: '90,000₮' }).price60, '90000');
  assert.equal(withChange(FORM, { price60: ' 9 0 0 0 0 ' }).price60, '90000');
  assert.equal(withChange(FORM, { price60: '-90000' }).price60, '90000');
  // A part of a tögrög pasted with the amount is left out: eighty thousand, as V1 keeps it, and not eight million.
  assert.equal(withChange(FORM, { price60: '80,000.00₮' }).price60, '80000');
  assert.equal(withChange(FORM, { price60: '-90000.50' }).price60, '90000');
  assert.equal(withChange(FORM, { price30: '50 000,00 ₮' }).price30, '50000');
  assert.equal(withChange(FORM, { price30: '1.500.000' }).price30, '1500000', 'dots between the thousands are no part of the amount');
  for (const pasted of ['80,000.00₮', '1,500,000.00', '50000.00']) assert.equal(Number(withChange(FORM, { price60: pasted }).price60), cleanProfile({ price60: pasted }).price60, pasted);
  assert.equal(withChange(FORM, { price30: 'үнэгүй' }).price30, '');
  assert.equal(withChange(FORM, { price30: '123456789012' }).price30, '12345678');
  assert.equal(withChange(FORM, { price30: '' }).price30, '');
  // The coach's own words keep their lines; the place is one line.
  assert.equal(withChange(FORM, { bio: 'Нэг\n\nХоёр' }).bio, 'Нэг\n\nХоёр');
  assert.equal(withChange(FORM, { place: 'MT Bogd \r\n driving range' }).place, 'MT Bogd driving range');
  // Each to the most its field lets in, a letter written in two halves never cut in two.
  assert.equal(withChange(FORM, { bio: 'а'.repeat(700) }).bio.length, 600);
  assert.equal(withChange(FORM, { place: 'а'.repeat(200) }).place.length, 120);
  const flags = withChange(FORM, { place: `${'а'.repeat(119)}⛳️🏌️` }).place;
  assert.equal(flags, `${'а'.repeat(119)}⛳`, 'the next letter has two halves and no room');
  assert.equal(withChange(FORM, { bio: `${'а'.repeat(599)}😀` }).bio, 'а'.repeat(599));
  assert.equal(withChange(FORM, { bio: `${'а'.repeat(598)}😀` }).bio, `${'а'.repeat(598)}😀`);
  // The fields' own limits. A price's field lets in twice the figures a price is kept in: pasted with its commas and
  // the currency's name it reaches the model whole — cut at eight letters by the phone it would be left a smaller price.
  assert.deepEqual(TYPED_MOST, { bio: 600, place: 120, price: 16 });
  assert.equal(PRICE_FIGURES, 8);
  assert.equal(withChange(FORM, { price60: 'MNT 1,500,000' }).price60, '1500000');
  assert.equal(withChange(FORM, { price60: '₮ 10,000,000 MNT' }).price60, '10000000');
  assert.ok('₮ 10,000,000 MNT'.length <= TYPED_MOST.price, 'the largest price, written out with its commas and the currency twice, fits its field');
  // With its möngö too — and where the currency's name before it leaves the last figure of the möngö no room, the price is still whole.
  assert.equal(withChange(FORM, { price60: '₮ 10,000,000.00' }).price60, '10000000');
  assert.ok('₮ 10,000,000.00'.length <= TYPED_MOST.price);
  assert.equal(withChange(FORM, { price60: 'MNT 10,000,000.00'.slice(0, TYPED_MOST.price) }).price60, '10000000');
});

test('what a save would keep, and whether that is anything other than what is kept', () => {
  assert.deepEqual(wordsOf(FORM), BASE);
  assert.equal(isChanged(BASE, FORM), false);
  // Space around the words is not kept, so it is no change; neither is a nought before a price.
  assert.equal(isChanged(BASE, { ...FORM, bio: `  ${FORM.bio}\n\n`, place: ` ${FORM.place} ` }), false);
  assert.equal(isChanged(BASE, { ...FORM, price60: '080000' }), false);
  assert.equal(isChanged(BASE, { ...FORM, bio: 'PGA-ийн гишүүн.' }), true);
  assert.equal(isChanged(BASE, { ...FORM, bio: 'PGA-ийн гишүүн.\n\nАнхан шатнаас.' }), true, 'a line between two');
  assert.equal(isChanged(BASE, { ...FORM, place: '' }), true);
  assert.equal(isChanged(BASE, { ...FORM, price60: '90000' }), true);
  assert.equal(isChanged(BASE, { ...FORM, price30: '' }), true);
  // The words are cut as the shared rule cuts them at the save: half a letter — what a field's own limit can leave of a
  // pasted one — is left out, and is no change.
  const half = '\ud83d';
  assert.deepEqual(wordsOf({ ...FORM, bio: `${FORM.bio}${half}`, place: `${half}${FORM.place}` }), BASE);
  assert.equal(isChanged(BASE, { ...FORM, bio: `${FORM.bio}${half}`, place: `${half}${FORM.place}` }), false);
  // A price of nothing, and one past the most the database keeps.
  assert.deepEqual(wordsOf({ bio: '', place: '', price60: '', price30: '0' }), { bio: '', place: '', price30: 0, price60: 0 });
  assert.equal(wordsOf({ ...FORM, price60: '99999999' }).price60, 10000000);
  assert.equal(isChanged({ bio: '', place: '', price30: 0, price60: 0 }, { bio: ' ', place: '', price60: '0', price30: '' }), false);
  // A form opened on a record saves that record.
  for (const base of [BASE, { bio: '', place: '', price30: 0, price60: 0 }, { ...BASE, price30: 0 }]) {
    assert.deepEqual(wordsOf(openForm(base)), base);
    assert.equal(isChanged(base, openForm(base)), false);
  }
});

test('why the words were not saved', () => {
  const WORDS: [WordsWhy, string][] = [
    ['offline', 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.'],
    ['busy', 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.'],
    ['not', 'Хадгалж чадсангүй'],
    ['refused', 'Хадгалж чадсангүй'],
  ];
  for (const [why, text] of WORDS) assert.equal(wordsTrouble(why, t), text, why);
  setLang('en');
  try {
    assert.equal(wordsTrouble('refused', t), 'Could not save');
    assert.equal(wordsTrouble('offline', t), 'No internet connection. Check it and try again.');
  } finally { setLang('mn'); }
});
