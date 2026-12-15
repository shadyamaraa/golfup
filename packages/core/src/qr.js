// A QR code for a short text — a page's own link — worked out as a square of
// dark and light modules, with nothing drawn: V2's Scorecard screen draws it
// on the phone, so a card can be opened on someone else's phone by pointing a
// camera at it. V1 prints the same link through the `qrcode` package; this is
// the part of the standard (ISO/IEC 18004) a link needs and no more: the text
// as bytes (UTF-8), error correction level M — the level V1 prints at — and
// versions 1 to 10, which hold up to 213 bytes. A longer text gets no code.
// scripts/test-qr.mjs holds every module of it to what the `qrcode` package
// draws for the same bytes. (Left to itself the package writes a run of
// digits or capitals more compactly: another pattern, the same text.)

// ---- Reed–Solomon over GF(256), the field of x^8 + x^4 + x^3 + x^2 + 1 ----

const EXP = new Uint8Array(510);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

// (x − α^0)(x − α^1)…(x − α^(degree−1)), highest power first.
function generator(degree) {
  let g = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(g.length + 1).fill(0);
    g.forEach((coef, j) => { next[j] ^= coef; next[j + 1] ^= mul(coef, EXP[i]); });
    g = next;
  }
  return g;
}

// The error correction codewords of one block: what is left of its data,
// read as a polynomial, after dividing by the generator.
function correction(data, degree) {
  const g = generator(degree);
  const rest = new Array(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ rest.shift();
    rest.push(0);
    for (let i = 0; i < degree; i++) rest[i] ^= mul(g[i + 1], factor);
  }
  return rest;
}

// ---- The symbol's sizes at level M (ISO/IEC 18004, table 9) ----

// Per version: error correction codewords in a block, how many blocks have
// the shorter length, the data codewords in such a block, and how many blocks
// carry one data codeword more.
const BLOCKS = [
  null,
  [10, 1, 16, 0], [16, 1, 28, 0], [26, 1, 44, 0], [18, 2, 32, 0], [24, 2, 43, 0],
  [16, 4, 27, 0], [18, 4, 31, 0], [22, 2, 38, 2], [22, 3, 36, 2], [26, 4, 43, 1],
];
// Where the small alignment squares are centred, along either axis.
const ALIGNMENT = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
export const QR_MAX_VERSION = BLOCKS.length - 1;

const dataCodewords = (version) => {
  const [, short, length, long] = BLOCKS[version];
  return short * length + long * (length + 1);
};
// A text in bytes: four bits to say so, its length (8 bits up to version 9, 16 from version 10), then the bytes.
const bitsNeeded = (byteCount, version) => 4 + (version < 10 ? 8 : 16) + 8 * byteCount;

/** The smallest version that holds this many bytes, or null when none of them does. */
export function qrVersionFor(byteCount) {
  for (let version = 1; version <= QR_MAX_VERSION; version++) {
    if (bitsNeeded(byteCount, version) <= dataCodewords(version) * 8) return version;
  }
  return null;
}

// The text's bytes as the symbol's codewords: the data filled to the version's
// room, cut into blocks, each block given its correction, and the blocks dealt
// out a codeword at a time.
function codewords(bytes, version) {
  const [ecLength, short, length, long] = BLOCKS[version];
  const room = dataCodewords(version);
  const bits = [];
  const put = (value, count) => { for (let i = count - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  put(0b0100, 4);
  put(bytes.length, version < 10 ? 8 : 16);
  for (const byte of bytes) put(byte, 8);
  put(0, Math.min(4, room * 8 - bits.length));   // the terminator, as much of it as fits
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    data.push(byte);
  }
  for (let pad = 0xec; data.length < room; pad ^= 0xec ^ 0x11) data.push(pad);

  const blocks = [];
  for (let b = 0, at = 0; b < short + long; b++) {
    const size = length + (b < short ? 0 : 1);
    const block = data.slice(at, at + size);
    at += size;
    blocks.push({ data: block, correction: correction(block, ecLength) });
  }
  const out = [];
  for (let i = 0; i <= length; i++) for (const block of blocks) if (i < block.data.length) out.push(block.data[i]);
  for (let i = 0; i < ecLength; i++) for (const block of blocks) out.push(block.correction[i]);
  return out;
}

// ---- The fifteen format bits and the eighteen version bits ----

const degree = (n) => 31 - Math.clz32(n);
// What is left of value·x^count after dividing by a generator polynomial, bit by bit.
function bchRest(value, count, poly) {
  let rest = value << count;
  while (rest && degree(rest) >= degree(poly)) rest ^= poly << (degree(rest) - degree(poly));
  return rest;
}
// Level M is written 00, then the mask's three bits; ten check bits; and the standard's own mask over all fifteen.
const formatBits = (mask) => ((mask << 10) | bchRest(mask, 10, 0x537)) ^ 0x5412;
const versionBits = (version) => (version << 12) | bchRest(version, 12, 0x1f25);

// ---- The square ----

// The modules that are the same whatever the text: the three finders with
// their light borders, the timing lines, the alignment squares, the version
// bits, and the room kept for the format bits. `fixed` marks them: they carry
// no data and take no mask.
function frame(version) {
  const size = 17 + 4 * version;
  const dark = new Uint8Array(size * size);
  const fixed = new Uint8Array(size * size);
  const set = (row, col, on) => {
    if (row < 0 || col < 0 || row >= size || col >= size) return;
    dark[row * size + col] = on ? 1 : 0;
    fixed[row * size + col] = 1;
  };

  for (const [top, left] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));   // 0 at the finder's centre, 4 on its light border
        set(top + r, left + c, ring <= 1 || ring === 3);
      }
    }
  }
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const centres = ALIGNMENT[version];
  for (const row of centres) {
    for (const col of centres) {
      // Three of the corners are the finders' own.
      if ((row === 6 && col === 6) || (row === 6 && col === size - 7) || (row === size - 7 && col === 6)) continue;
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(row + r, col + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
    }
  }
  // The format bits' places, filled in once the mask is chosen; and the one module that is always dark.
  for (let i = 0; i < 9; i++) if (i !== 6) { set(8, i, false); set(i, 8, false); }
  for (let i = 1; i <= 8; i++) { set(8, size - i, false); set(size - i, 8, false); }
  set(size - 8, 8, true);
  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const on = (bits >> i) & 1;
      const a = Math.floor(i / 3), b = (i % 3) + size - 11;
      set(a, b, on);
      set(b, a, on);
    }
  }
  return { size, dark, fixed };
}

// The codewords laid into the free modules: two columns at a time from the
// right edge, up and then down, the column of the timing line stepped over.
// What is left over at the end stays light.
function place({ size, dark, fixed }, words) {
  let bit = 0;
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let n = 0; n < size; n++) {
      const row = up ? size - 1 - n : n;
      for (const c of [col, col - 1]) {
        if (fixed[row * size + c]) continue;
        const word = words[bit >> 3];
        dark[row * size + c] = word === undefined ? 0 : (word >> (7 - (bit & 7))) & 1;
        bit++;
      }
    }
    up = !up;
  }
}

// The eight masks: which data modules each of them turns over.
const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r * c) % 3) + ((r + c) % 2)) % 2 === 0,
];

// A copy of the square with one mask over its data and that mask's format bits in place.
function masked({ size, dark, fixed }, mask) {
  const out = Uint8Array.from(dark);
  const turns = MASKS[mask];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!fixed[row * size + col] && turns(row, col)) out[row * size + col] ^= 1;
    }
  }
  const bits = formatBits(mask);
  for (let i = 0; i < 15; i++) {
    const on = (bits >> i) & 1;
    // Once down the left finder's side and under the bottom one…
    out[(i < 6 ? i : i < 8 ? i + 1 : size - 15 + i) * size + 8] = on;
    // …and once under the left finder and the right one.
    out[8 * size + (i < 8 ? size - 1 - i : i === 8 ? 7 : 14 - i)] = on;
  }
  return out;
}

// How hard a square is to read, by the standard's four rules: long runs of
// one colour, 2×2 blocks of one colour, anything that looks like a finder
// (1:1:3:1:1 with four light modules beside it), and a share of dark modules
// away from a half. The last rule's rounding is taken the way the `qrcode`
// package takes it, so the test can hold the mask chosen here to the one the
// package chooses for the same bytes.
function penalty(modules, size) {
  let points = 0;
  const at = (row, col) => modules[row * size + col];
  for (let i = 0; i < size; i++) {
    for (const line of [(j) => at(i, j), (j) => at(j, i)]) {
      let run = 0, last = -1, window = 0;
      for (let j = 0; j < size; j++) {
        const m = line(j);
        if (m === last) run++;
        else { if (run >= 5) points += run - 2; last = m; run = 1; }
        window = ((window << 1) & 0x7ff) | m;
        if (j >= 10 && (window === 0x5d0 || window === 0x05d)) points += 40;
      }
      if (run >= 5) points += run - 2;
    }
  }
  for (let row = 0; row < size - 1; row++) {
    for (let col = 0; col < size - 1; col++) {
      const sum = at(row, col) + at(row, col + 1) + at(row + 1, col) + at(row + 1, col + 1);
      if (sum === 0 || sum === 4) points += 3;
    }
  }
  let darkCount = 0;
  for (const m of modules) darkCount += m;
  return points + 10 * Math.abs(Math.ceil((darkCount * 100 / modules.length) / 5) - 10);
}

// A text as its UTF-8 bytes, without leaning on TextEncoder (Hermes has had it only lately).
function utf8(text) {
  const out = [];
  for (const ch of String(text)) {
    const point = ch.codePointAt(0);
    const cp = point >= 0xd800 && point <= 0xdfff ? 0xfffd : point;   // half of a pair on its own: the replacement character
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
  }
  return out;
}

/**
 * The QR code of a text: { size, version, mask, modules }, where modules is
 * size × size of 1 (dark) and 0 (light), row by row. null for an empty text
 * and for one too long for version 10 (over 213 bytes). The mask is the one
 * that reads best, unless one of the eight is asked for by number.
 */
export function qrCode(text, { mask } = {}) {
  const bytes = utf8(text ?? '');
  const version = bytes.length ? qrVersionFor(bytes.length) : null;
  if (!version) return null;
  const square = frame(version);
  place(square, codewords(bytes, version));
  const { size } = square;
  if (Number.isInteger(mask) && mask >= 0 && mask < MASKS.length) {
    return { size, version, mask, modules: masked(square, mask) };
  }
  let best = null;
  for (let m = 0; m < MASKS.length; m++) {
    const modules = masked(square, m);
    const points = penalty(modules, size);
    if (!best || points < best.points) best = { mask: m, modules, points };
  }
  return { size, version, mask: best.mask, modules: best.modules };
}

/**
 * A code as the path of its dark modules, each run along a row one rectangle,
 * in a drawing `size + 2 × quiet` units wide: what an SVG <path d> takes.
 * `quiet` is the light border a camera needs around the code — four modules
 * by the standard.
 */
export function qrPath(code, quiet = 4) {
  if (!code) return '';
  const { size, modules } = code;
  let d = '';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!modules[row * size + col]) continue;
      let end = col;
      while (end + 1 < size && modules[row * size + end + 1]) end++;
      d += `M${col + quiet} ${row + quiet}h${end - col + 1}v1h-${end - col + 1}z`;
      col = end;
    }
  }
  return d;
}
