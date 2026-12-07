// scripts/test-qr.mjs
// The QR code the V2 app draws for a card's link (packages/core/src/qr.js),
// held module for module to what the `qrcode` package — the one V1 prints its
// own QR codes with — draws for the same bytes at the same level.

import test from 'node:test';
import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import { QR_MAX_VERSION, qrCode, qrPath, qrVersionFor } from '../packages/core/src/qr.js';

// The package's symbol for a text taken as bytes, at level M: { size, version, mask, modules }.
function theirs(text, mask) {
  const q = QRCode.create([{ data: text, mode: 'byte' }], { errorCorrectionLevel: 'M', ...(mask === undefined ? {} : { maskPattern: mask }) });
  return { size: q.modules.size, version: q.version, mask: q.maskPattern, modules: Uint8Array.from(q.modules.data) };
}
const same = (mine, other, what) => {
  assert.ok(mine, `${what}: no code`);
  assert.equal(mine.version, other.version, `${what}: version`);
  assert.equal(mine.size, other.size, `${what}: size`);
  assert.equal(mine.mask, other.mask, `${what}: mask`);
  // Compared as text, so a difference names the first row it is in.
  const rows = (q) => Array.from({ length: q.size }, (_, r) => Array.from(q.modules.subarray(r * q.size, (r + 1) * q.size)).join(''));
  assert.deepEqual(rows(mine), rows(other), `${what}: modules`);
};

// A seeded generator: the same texts on every run.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const URL_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_/#:.?=&%';
const text = (rand, length) => Array.from({ length }, () => URL_CHARS[Math.floor(rand() * URL_CHARS.length)]).join('');
// The most bytes each version holds at level M (ISO/IEC 18004, table 7).
const MOST = [null, 14, 26, 42, 62, 84, 106, 122, 152, 180, 213];

test('a card\'s link is drawn as the qrcode package draws those bytes', () => {
  for (const link of [
    'https://ubgolf.club/#/scorecard/-OaBcDeFgHiJkLmNoPqR',
    'https://ubgolf.club/#/scorecard/g1',
    'https://ubgolf.club/#/scorecard/-Nx7_0123456789abcdef',
  ]) {
    same(qrCode(link), theirs(link), link);
  }
});

test('every length a code of versions 1 to 10 can hold, with the mask chosen by the rules', () => {
  const rand = seeded(20261207);
  for (let length = 1; length <= MOST[QR_MAX_VERSION]; length++) {
    const t = text(rand, length);
    same(qrCode(t), theirs(t), `${length} bytes`);
  }
});

test('each of the eight masks, asked for by number, at every version', () => {
  const rand = seeded(12);
  for (let version = 1; version <= QR_MAX_VERSION; version++) {
    for (const length of [MOST[version - 1] === null ? 1 : MOST[version - 1] + 1, MOST[version]]) {
      const t = text(rand, length);
      for (let mask = 0; mask < 8; mask++) {
        const mine = qrCode(t, { mask });
        assert.equal(mine.mask, mask);
        same(mine, theirs(t, mask), `version ${version}, ${length} bytes, mask ${mask}`);
      }
    }
  }
});

test('the smallest version that holds the text is the one used', () => {
  assert.equal(QR_MAX_VERSION, 10);
  for (let version = 1; version <= QR_MAX_VERSION; version++) {
    assert.equal(qrVersionFor(MOST[version]), version);
    assert.equal(qrVersionFor(MOST[version] + 1), version < QR_MAX_VERSION ? version + 1 : null);
    assert.equal(qrCode('a'.repeat(MOST[version])).version, version);
    assert.equal(qrCode('a'.repeat(MOST[version])).size, 17 + 4 * version);
    assert.equal(theirs('a'.repeat(MOST[version])).version, version);
  }
});

test('a text is its UTF-8 bytes: Cyrillic, a symbol outside the first plane', () => {
  for (const t of ['Тэмүүлэн · Sky Resort', 'өү ӨҮ ё Ё', '⛳ 18 нүх 🏌️', 'aé€🏆z']) {
    same(qrCode(t), theirs(t), t);
  }
});

test('no code for nothing, and none for a text that does not fit', () => {
  assert.equal(qrCode(''), null);
  assert.equal(qrCode(null), null);
  assert.equal(qrCode(undefined), null);
  assert.equal(qrCode('a'.repeat(214)), null);
  // 107 two-byte letters are 214 bytes: counted in bytes, not letters.
  assert.equal(qrCode('ө'.repeat(107)), null);
  assert.equal(qrCode('ө'.repeat(106)).version, 10);
  assert.equal(qrPath(null), '');
});

test('a mask that is not one of the eight is chosen by the rules instead', () => {
  const link = 'https://ubgolf.club/#/scorecard/g1';
  const chosen = qrCode(link);
  for (const mask of [8, -1, 1.5, '3', null, undefined, NaN]) assert.deepEqual(qrCode(link, { mask }), chosen);
});

test('without the package: the corners, the timing lines and the format bits are where the standard puts them', () => {
  const q = qrCode('https://ubgolf.club/#/scorecard/g1', { mask: 0 });
  const at = (r, c) => q.modules[r * q.size + c];
  const finder = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111'];
  for (const [top, left] of [[0, 0], [0, q.size - 7], [q.size - 7, 0]]) {
    for (let r = 0; r < 7; r++) assert.equal(Array.from({ length: 7 }, (_, c) => at(top + r, left + c)).join(''), finder[r]);
  }
  for (let i = 8; i < q.size - 8; i++) {
    assert.equal(at(6, i), i % 2 === 0 ? 1 : 0);
    assert.equal(at(i, 6), i % 2 === 0 ? 1 : 0);
  }
  assert.equal(at(q.size - 8, 8), 1);
  // Level M with mask 0 is the bare pattern the standard lays over the format bits: 101010000010010.
  const down = [0, 1, 2, 3, 4, 5, 7, 8, ...Array.from({ length: 7 }, (_, i) => q.size - 7 + i)].map(r => at(r, 8));
  const across = [...Array.from({ length: 8 }, (_, i) => q.size - 1 - i), 7, 5, 4, 3, 2, 1, 0].map(c => at(8, c));
  const number = (bits) => bits.reduce((n, b, i) => n | (b << i), 0);
  assert.equal(number(down), 0b101010000010010);
  assert.equal(number(across), 0b101010000010010);
});

test('the path draws exactly the dark modules, inside the light border', () => {
  const rand = seeded(7);
  for (const length of [1, 40, 150]) {
    const q = qrCode(text(rand, length));
    for (const quiet of [4, 0, 2]) {
      const drawn = new Uint8Array(q.size * q.size);
      const d = qrPath(q, quiet);
      const boxes = [...d.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)];
      assert.equal(boxes.map(m => m[0]).join(''), d, 'nothing in the path but rectangles one module high');
      for (const [, x, y, w, back] of boxes) {
        assert.equal(w, back);
        for (let i = 0; i < Number(w); i++) {
          const col = Number(x) - quiet + i, row = Number(y) - quiet;
          assert.ok(col >= 0 && col < q.size && row >= 0 && row < q.size);
          assert.equal(drawn[row * q.size + col], 0, 'no module drawn twice');
          drawn[row * q.size + col] = 1;
        }
      }
      assert.deepEqual(drawn, q.modules);
    }
    // Four modules of light border unless told otherwise.
    assert.equal(qrPath(q), qrPath(q, 4));
  }
});
