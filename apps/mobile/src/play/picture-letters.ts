// How wide a line of the picture's small letters is, worked out from the
// letters themselves — so that what a line says can be chosen to fit it
// before anything is drawn. A phone cannot be asked how wide a line would be
// until it has drawn it, and the picture is made in one drawing.
//
// The advances are Inter Regular's own, the face the app carries
// (@expo-google-fonts/inter) and sets the picture's small lines in: in
// thousandths of the letter's size, rounded up. A letter's is the font
// file's own word (test/picture-letters.test.ts reads each back from it).
// The figures, the signs and the marks that stand beside a figure are other
// glyphs in the picture's lines, which are set with tabular-nums — every
// figure one width — and those were measured as a browser draws them.
// Kerning is left out: it only ever draws a line a shade narrower (by under
// 1% in the lines of names tried, by 2.6% in one made to show it), so a line
// that is said to fit, fits.
//
// A letter the lists do not hold — another alphabet, an emoji — is taken as
// wider than any they hold.

/** A figure, and a sign set as one: all of one width. */
const FIGURE = 649;
/** The space and the marks that stand beside a figure: of one width too. */
const MARK = 269;
/** A letter the lists do not hold: an emoji is about 1250, a letter of the widest alphabets 1000. */
const UNKNOWN = 1300;

/** Letters, and the advance of each in the same order. */
export const PICTURE_LETTERS: readonly (readonly [letters: string, advances: readonly number[]])[] = [
  [' ,.:;', [MARK, MARK, MARK, MARK, MARK]],
  ['0123456789', [FIGURE, FIGURE, FIGURE, FIGURE, FIGURE, FIGURE, FIGURE, FIGURE, FIGURE, FIGURE]],
  ['-−+*', [FIGURE, FIGURE, FIGURE, FIGURE]],
  ['()', [391, 391]],
  ['·/\'’!?"«»_&№', [289, 361, 300, 261, 288, 512, 466, 583, 583, 457, 645, 1093]],
  ['abcdefghijklmnopqrstuvwxyz', [
    562, 613, 572, 613, 584, 371, 614, 592, 243, 243, 549, 243, 876, 591, 600, 613, 613, 377, 528, 328, 592, 563, 819, 546, 563, 553,
  ]],
  ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', [
    690, 655, 731, 722, 602, 591, 747, 744, 269, 571, 672, 566, 904, 754, 765, 639, 765, 644, 642, 646, 745, 690, 986, 683, 679, 629,
  ]],
  ['öüÖÜ', [600, 592, 765, 745]],
  ['абвгдеёжзийклмноөпрстуүфхцчшщъыьэюя', [
    562, 594, 565, 437, 614, 584, 584, 811, 495, 592, 592, 542, 576, 771, 589, 600, 600, 588, 613, 572, 466, 563, 563, 688, 546, 598, 578,
    823, 837, 644, 737, 559, 572, 843, 555,
  ]],
  ['АБВГДЕЁЖЗИЙКЛМНОӨПРСТУҮФХЦЧШЩЪЫЬЭЮЯ', [
    690, 646, 655, 579, 820, 602, 602, 960, 618, 754, 754, 672, 749, 904, 744, 765, 765, 744, 639, 731, 646, 629, 679, 829, 683, 721, 701,
    958, 973, 817, 883, 650, 731, 1015, 644,
  ]],
  ['әғқңұһіӘҒҚҢҰҺІ', [584, 437, 562, 604, 563, 592, 243, 746, 579, 707, 758, 679, 701, 269]],
];

const ADVANCE = new Map<string, number>();
for (const [letters, advances] of PICTURE_LETTERS) [...letters].forEach((letter, i) => ADVANCE.set(letter, advances[i] ?? UNKNOWN));

/**
 * How wide one line of the picture's small letters is, set at `size`: in the
 * measure the size is in. Never less than the line is drawn, by more than a
 * thousandth.
 */
export function lettersWidth(text: string, size: number): number {
  let sum = 0;
  for (const letter of text) sum += ADVANCE.get(letter) ?? UNKNOWN;
  return sum * size / 1000;
}
