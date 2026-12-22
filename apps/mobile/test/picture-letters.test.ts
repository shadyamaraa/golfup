import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PICTURE_LETTERS, lettersWidth } from '../src/play/picture-letters.ts';

const letters = PICTURE_LETTERS.flatMap(([list]) => [...list]);

/**
 * A font file's own word on how far each letter moves the line on (its `hmtx` table, by way of `cmap`), in
 * thousandths of the letter's size: enough of the TrueType format to read that, and no more.
 */
function advancesOf(file: URL): (letter: string) => number | null {
  const font = fs.readFileSync(file);
  const tables = new Map<string, number>();
  for (let i = 0; i < font.readUInt16BE(4); i++) tables.set(font.toString('latin1', 12 + 16 * i, 16 + 16 * i), font.readUInt32BE(20 + 16 * i));
  const at = (tag: string): number => { const off = tables.get(tag); assert.ok(off !== undefined, tag); return off; };
  const perEm = font.readUInt16BE(at('head') + 18);
  const metrics = font.readUInt16BE(at('hhea') + 34);
  const cmap = at('cmap');
  // The table of every letter, not only the first 65,536 (format 12): where a letter stands, and its glyph.
  let groups = -1;
  for (let i = 0; i < font.readUInt16BE(cmap + 2); i++) {
    const sub = cmap + font.readUInt32BE(cmap + 8 + 8 * i);
    if (font.readUInt16BE(sub) === 12) groups = sub;
  }
  assert.ok(groups >= 0, 'a format 12 table');
  return (letter) => {
    const code = letter.codePointAt(0) as number;
    for (let i = 0; i < font.readUInt32BE(groups + 12); i++) {
      const start = font.readUInt32BE(groups + 16 + 12 * i);
      const end = font.readUInt32BE(groups + 20 + 12 * i);
      if (code < start || code > end) continue;
      const glyph = font.readUInt32BE(groups + 24 + 12 * i) + code - start;
      return font.readUInt16BE(at('hmtx') + 4 * Math.min(glyph, metrics - 1)) / perEm * 1000;
    }
    return null;
  };
}

test('every letter of the lists has its advance, and stands in them once', () => {
  for (const [list, advances] of PICTURE_LETTERS) assert.equal([...list].length, advances.length, list);
  assert.equal(new Set(letters).size, letters.length);
  for (const [, advances] of PICTURE_LETTERS) for (const a of advances) assert.ok(Number.isInteger(a) && a > 200 && a < 1100, String(a));
  // The alphabets a member's name is written in, both cases; the figures; what stands between names and figures.
  for (const ch of 'абвгдеёжзийклмноөпрстуүфхцчшщъыьэюяАБВГДЕЁЖЗИЙКЛМНОӨПРСТУҮФХЦЧШЩЪЫЬЭЮЯ') assert.ok(letters.includes(ch), ch);
  for (const ch of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') assert.ok(letters.includes(ch), ch);
  for (const ch of ' ,.:-−+·/') assert.ok(letters.includes(ch), ch);
});

test('the advances are the font\'s own: every letter\'s is read back from the file the app carries', () => {
  const own = advancesOf(new URL('../node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf', import.meta.url));
  // The figures and what the picture's lines set at a figure's side are other glyphs under tabular-nums, which the
  // file's first table of advances does not say: those were measured as drawn, and are held below.
  const TABULAR = '0123456789 ,.:;-−+*()';
  let held = 0;
  for (const letter of letters) {
    if (TABULAR.includes(letter)) continue;
    const exact = own(letter);
    assert.ok(exact !== null, `the font has no «${letter}»`);
    const listed = lettersWidth(letter, 1000);
    // Rounded up to a whole thousandth.
    assert.equal(listed, Math.ceil(exact - 1e-9), `«${letter}» is ${exact} in the font and ${listed} in the list`);
    held += 1;
  }
  assert.equal(held, 152);
  assert.equal(letters.length, 152 + [...TABULAR].length);
  // A tabular figure is as wide as the widest of the font's own figures, or wider; the marks beside one are narrower
  // than their own glyphs by a little, a hyphen and a bracket wider.
  for (const figure of '0123456789') assert.ok(lettersWidth(figure, 1000) >= (own(figure) as number), figure);
  assert.deepEqual([own(' '), own(','), own('-'), own('(')].map(a => Math.round(a as number)), [281, 288, 460, 365]);
  assert.deepEqual([' ', ',', '-', '('].map(ch => lettersWidth(ch, 1000)), [269, 269, 649, 391]);
  // Every one of them as it was measured: the marks of one width, a sign as wide as a figure, the two brackets alike.
  assert.deepEqual([...TABULAR].map(ch => lettersWidth(ch, 1000)), [
    649, 649, 649, 649, 649, 649, 649, 649, 649, 649, 269, 269, 269, 269, 269, 649, 649, 649, 649, 391, 391,
  ]);
  // A letter the font does not draw at all.
  assert.equal(own('中'), null);
});

test('a line is as wide as its letters, at the size it is set in', () => {
  assert.equal(lettersWidth('', 8.5), 0);
  // «а» is 562 thousandths of its size, a figure 649, a space 269.
  assert.equal(lettersWidth('а', 1000), 562);
  assert.equal(lettersWidth('а', 8.5), 562 * 8.5 / 1000);
  assert.equal(lettersWidth('а 7', 1000), 562 + 269 + 649);
  assert.equal(lettersWidth('Бат', 1000), 646 + 562 + 466);
  // Twice the size, twice as wide; two lines one after the other, their sum.
  assert.equal(lettersWidth('F9: Бат −2', 17), 2 * lettersWidth('F9: Бат −2', 8.5));
  assert.ok(Math.abs(lettersWidth('F9: Бат −2 · B9: Дорж −1', 8.5) - lettersWidth('F9: Бат −2', 8.5) - lettersWidth(' · B9: Дорж −1', 8.5)) < 1e-9);
});

test('the figures and the signs are of one width, so a figure more or less moves nothing else', () => {
  for (const ch of '0123456789-−+') assert.equal(lettersWidth(ch, 1000), 649, ch);
  assert.equal(lettersWidth('−3', 8.5), lettersWidth('33', 8.5));
  assert.equal(lettersWidth('F9: Бат −2', 8.5), lettersWidth('F9: Бат +9', 8.5));
});

test('a letter the lists do not hold is taken as wider than any they do', () => {
  const widest = Math.max(...letters.map(ch => lettersWidth(ch, 1000)));
  assert.equal(widest, 1093);
  for (const ch of ['中', 'ᠮ', '😀', 'ß', '\u0301']) assert.equal(lettersWidth(ch, 1000), 1300, ch);
  // One letter, though it is written in two units.
  assert.equal([...'😀'].length, 1);
  assert.equal('😀'.length, 2);
  assert.equal(lettersWidth('Бат 😀', 1000), 646 + 562 + 466 + 269 + 1300);
});

test('against what a browser draws with the app\'s own font: never narrower, and wider by a little', () => {
  // Measured in the picture's own line (Inter Regular at 8.5 with the tabular figures, kerning as it is drawn), in
  // the build's page; the last two are made of pairs the font draws closer together.
  const DRAWN: [string, number][] = [
    ['F9: Бат −2 · B9: Дорж −1', 102.55],
    ['F9: Ганзориг, Билгүүн −3 · B9: Ганзориг −2', 177.34],
    ['F9: Ганзориг, Билгүүн −3 · B9: Ганзориг, Тэмүүлэн −2', 221.92],
    ['F9: Бат-Эрдэнэ, Мөнхбаяр −3 · B9: Энхтүвшин −2', 208.73],
    ['F9: Мөнх-Эрдэнэ, Энхтүвшин −3 · B9: Отгонбаяр, Эрдэнэбат −2', 268.33],
    ['F9: 2 тоглогч тэнцсэн −3 · B9: 2 тоглогч тэнцсэн −2', 213.41],
    ['F9: 3 тоглогч тэнцсэн −3 · B9: 12 тоглогч тэнцсэн −12', 224.42],
    ['F9: Мөнх-Эрдэнэбаатар −3 · B9: Мөнх-Эрдэнэбаатар −2', 239.72],
    ['F9: Мөнх-Эрдэнэбаатар, Энхтүвшинбаяр −3 · B9: Мөнх-Эрдэнэбаатар −2', 310.72],
    ['F9: Мөнхжин, Шижирмаа −8 · B9: Жамъяншаравжав −9', 231.89],
    ['F9: Ганзориг, Билгүүн 33 · B9: Ганзориг 34', 177.34],
    ['F9: 2 players tied −3 · B9: 2 players tied −2', 172.84],
    ['F9: Alexander, Christopher −3 · B9: Maximilian, Sebastian −2', 243.38],
    ['B9: Туяа, Уянга +1.5', 83.48],
    ['F9: Tom, Va −10.5 · B9: AVATAR, To −0.5', 163.89],
  ];
  for (const [line, drawn] of DRAWN) {
    const worked = lettersWidth(line, 8.5);
    assert.ok(worked >= drawn * 0.999, `${line}: ${worked} is narrower than ${drawn}`);
    assert.ok(worked <= drawn * 1.03, `${line}: ${worked} is wider than ${drawn} by more than three in a hundred`);
  }
  // The lines of names alone, without the two made to show the kerning: within one and a half in a hundred.
  for (const [line, drawn] of DRAWN.slice(0, -2)) assert.ok(lettersWidth(line, 8.5) <= drawn * 1.015, line);
});
