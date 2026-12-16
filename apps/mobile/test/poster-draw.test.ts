import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSTER_MAX_CHARS, THUMB_MAX_CHARS } from '@ubgolf/core/coaching-programs';
import { POSTER_TRIES, THUMB_TRIES, posterPictures } from '@ubgolf/core/program-form';
import { drawWith, type Drawing, type Library } from '../src/coaching/poster-draw.ts';

type Saved = { uri: string; base64?: string };
type Asked = { base64: boolean; compress: number; format: string };

/**
 * A library that draws nothing and writes down, in order, everything it is
 * asked for. `save` answers for a picture written out (or throws, as a
 * library does that cannot write the kind), `render` may throw for a
 * drawing that cannot be made, `size` is what a picture read at `px` comes
 * out as.
 */
function library(set: {
  web?: boolean;
  extent?: boolean | 'throws';
  save?: (asked: Asked, drawn: number, px: number) => Saved | Promise<Saved>;
  render?: (drawn: number) => void;
  size?: (px: number) => { width: number; height: number };
  manipulate?: () => void;
  formats?: Record<string, string>;
} = {}) {
  const web = set.web === true;
  const extent = set.extent ?? web;
  const size = set.size ?? (px => ({ width: px, height: Math.round(px * 0.75) }));
  const save = set.save ?? (asked => ({ uri: `file:///cache/${asked.format}`, base64: 'QUJD' }));
  const log: string[] = [];
  let drawings = 0;
  let pictures = 0;
  const lib: Library<string> = {
    web,
    // The library's own names, told apart from the kinds asked for.
    formats: set.formats ?? { webp: 'WEBP', jpeg: 'JPEG' },
    forget: uri => { log.push(`forget ${uri}`); },
    manipulate(uri, options) {
      set.manipulate?.();
      drawings += 1;
      const d = drawings;
      log.push(`manipulate#${d} ${uri} ${options.maxWidth}x${options.maxHeight}`);
      let ground = '';
      const drawing: Drawing<string> = {
        renderAsync: async () => {
          pictures += 1;
          const n = pictures;
          try {
            set.render?.(n);
          } catch (e) {
            log.push(`render#${d} fails`);
            throw e;
          }
          log.push(`render#${d} drawn#${n}${ground ? ` on ${ground}` : ''}`);
          return {
            ...size(options.maxWidth),
            saveAsync: async (asked: Asked) => {
              log.push(`save drawn#${n} ${JSON.stringify(asked)}`);
              return save(asked, n, options.maxWidth);
            },
            release: () => { log.push(`release drawn#${n}`); },
          };
        },
        release: () => { log.push(`release drawing#${d}`); },
      };
      if (extent) {
        drawing.extent = (o) => {
          if (extent === 'throws') throw new Error('no ground');
          ground = `${o.backgroundColor} ${o.originX},${o.originY} ${o.width}x${o.height}`;
          log.push(`extent#${d} ${ground}`);
        };
      }
      return drawing;
    },
  };
  return { lib, log };
}

/** What the library made, and what was given back to it: the two are the same where each thing was given back once and none is left. */
function givenBack(log: string[]) {
  const made: string[] = [];
  for (const line of log) {
    const drawing = /^manipulate(#\d+)/.exec(line);
    if (drawing) made.push(`drawing${drawing[1]}`);
    const drawn = /^render#\d+ (drawn#\d+)/.exec(line);
    if (drawn) made.push(drawn[1]);
  }
  const back = log.filter(line => line.startsWith('release ')).map(line => line.slice('release '.length));
  return { made: made.sort(), back: back.sort() };
}

test('a phone: the picture read no larger than the try asks, written once as the kind asked for, and all of it given back', async () => {
  const { lib, log } = library();
  assert.equal(await drawWith(lib, 'file:///picked.heic')(1400, 0.82, 'webp'), 'data:image/webp;base64,QUJD');
  assert.deepEqual(log, [
    'manipulate#1 file:///picked.heic 1400x1400',
    'render#1 drawn#1',
    'save drawn#1 {"base64":true,"compress":0.82,"format":"WEBP"}',
    'release drawn#1',
    'release drawing#1',
  ]);
  // A JPEG on a phone is written as the phone writes one: no ground is put under it, though the library had the means.
  const jpeg = library({ extent: true });
  assert.equal(await drawWith(jpeg.lib, 'file:///picked.png')(800, 0.65, 'jpeg'), 'data:image/jpeg;base64,QUJD');
  assert.deepEqual(jpeg.log, [
    'manipulate#1 file:///picked.png 800x800',
    'render#1 drawn#1',
    'save drawn#1 {"base64":true,"compress":0.65,"format":"JPEG"}',
    'release drawn#1',
    'release drawing#1',
  ]);
});

test('a browser: the address the written picture was put at is given back', async () => {
  const { lib, log } = library({ web: true, save: (asked, n) => ({ uri: `blob:saved-${n}`, base64: 'QUJD' }) });
  assert.equal(await drawWith(lib, 'blob:picked')(1400, 0.82, 'webp'), 'data:image/webp;base64,QUJD');
  assert.deepEqual(log, [
    'manipulate#1 blob:picked 1400x1400',
    'render#1 drawn#1',
    'save drawn#1 {"base64":true,"compress":0.82,"format":"WEBP"}',
    'forget blob:saved-1',
    'release drawn#1',
    'release drawing#1',
  ]);
  // Only an address a browser made is given back; a phone's library is never asked to.
  const other = library({ web: true, save: () => ({ uri: 'data:image/webp;base64,QUJD', base64: 'QUJD' }) });
  await drawWith(other.lib, 'blob:picked')(1400, 0.82, 'webp');
  assert.equal(other.log.some(line => line.startsWith('forget')), false);
  const phone = library({ save: () => ({ uri: 'blob:odd', base64: 'QUJD' }) });
  await drawWith(phone.lib, 'file:///picked.jpg')(1400, 0.82, 'webp');
  assert.equal(phone.log.some(line => line.startsWith('forget')), false);
});

test('a browser\'s JPEG: white is put under the picture, the size it was read at, and it is drawn again', async () => {
  const { lib, log } = library({ web: true, save: (asked, n) => ({ uri: `blob:saved-${n}`, base64: 'QUJD' }) });
  assert.equal(await drawWith(lib, 'blob:picked')(1200, 0.78, 'jpeg'), 'data:image/jpeg;base64,QUJD');
  assert.deepEqual(log, [
    'manipulate#1 blob:picked 1200x1200',
    'render#1 drawn#1',
    'release drawn#1',
    'extent#1 #ffffff 0,0 1200x900',
    'render#1 drawn#2 on #ffffff 0,0 1200x900',
    'save drawn#2 {"base64":true,"compress":0.78,"format":"JPEG"}',
    'forget blob:saved-2',
    'release drawn#2',
    'release drawing#1',
  ]);
  assert.deepEqual(givenBack(log).made, givenBack(log).back);
  // The ground is as large as the picture came out, not as the try asked: a picture is never enlarged.
  const small = library({ web: true, size: () => ({ width: 640, height: 480 }) });
  await drawWith(small.lib, 'blob:picked')(1400, 0.82, 'jpeg');
  assert.equal(small.log[3], 'extent#1 #ffffff 0,0 640x480');
  // A WebP keeps what the picture lets show through: nothing is put under it.
  const webp = library({ web: true });
  await drawWith(webp.lib, 'blob:picked')(1200, 0.78, 'webp');
  assert.equal(webp.log.some(line => line.startsWith('extent')), false);
  // A library with no means of a ground writes the picture as it is.
  const bare = library({ web: true, extent: false });
  assert.equal(await drawWith(bare.lib, 'blob:picked')(1200, 0.78, 'jpeg'), 'data:image/jpeg;base64,QUJD');
  assert.deepEqual(bare.log.map(line => line.split(' ')[0]), ['manipulate#1', 'render#1', 'save', 'release', 'release']);
});

test('a kind the phone does not write is answered with nothing, and what was drawn is still given back', async () => {
  const { lib, log } = library({ web: true, save: () => { throw new Error('The browser does not support encoding image/webp'); } });
  assert.equal(await drawWith(lib, 'blob:picked')(1400, 0.82, 'webp'), null);
  assert.deepEqual(log, [
    'manipulate#1 blob:picked 1400x1400',
    'render#1 drawn#1',
    'save drawn#1 {"base64":true,"compress":0.82,"format":"WEBP"}',
    'release drawn#1',
    'release drawing#1',
  ]);
  // A kind the library has no name for — or one only every object has: nothing is read for it.
  for (const kind of ['png', 'avif', '', 'toString', 'constructor']) {
    const unnamed = library();
    assert.equal(await drawWith(unnamed.lib, 'file:///picked.jpg')(1400, 0.82, kind), null, kind);
    assert.deepEqual(unnamed.log, []);
  }
  const jpegOnly = library({ formats: { jpeg: 'JPEG' } });
  assert.equal(await drawWith(jpegOnly.lib, 'file:///picked.jpg')(1400, 0.82, 'webp'), null);
  assert.equal(await drawWith(jpegOnly.lib, 'file:///picked.jpg')(1400, 0.82, 'jpeg'), 'data:image/jpeg;base64,QUJD');
  // Written, but with no picture in the answer: nothing either, and the address is given back all the same.
  for (const base64 of [undefined, '']) {
    const none = library({ web: true, save: () => ({ uri: 'blob:saved', base64 }) });
    assert.equal(await drawWith(none.lib, 'blob:picked')(1400, 0.82, 'webp'), null);
    assert.deepEqual(none.log.slice(3), ['forget blob:saved', 'release drawn#1', 'release drawing#1']);
  }
});

test('a picture that cannot be read is thrown, with everything given back', async () => {
  // Not read at all.
  const unread = library({ render: () => { throw new Error('ERR_IMAGE_MANIPULATOR_LOAD'); } });
  await assert.rejects(drawWith(unread.lib, 'file:///picked.txt')(1400, 0.82, 'webp'), /ERR_IMAGE_MANIPULATOR_LOAD/);
  assert.deepEqual(unread.log, ['manipulate#1 file:///picked.txt 1400x1400', 'render#1 fails', 'release drawing#1']);
  // Read, and not drawn again over its ground: the first drawing is given back once, not twice.
  const second = library({ web: true, render: (n) => { if (n === 2) throw new Error('no canvas'); } });
  await assert.rejects(drawWith(second.lib, 'blob:picked')(1400, 0.82, 'jpeg'), /no canvas/);
  assert.deepEqual(second.log, [
    'manipulate#1 blob:picked 1400x1400',
    'render#1 drawn#1',
    'release drawn#1',
    'extent#1 #ffffff 0,0 1400x1050',
    'render#1 fails',
    'release drawing#1',
  ]);
  // A ground that cannot be laid (a picture with no size).
  const ground = library({ web: true, extent: 'throws', size: () => ({ width: 0, height: 0 }) });
  await assert.rejects(drawWith(ground.lib, 'blob:picked')(1400, 0.82, 'jpeg'), /no ground/);
  assert.deepEqual(ground.log, ['manipulate#1 blob:picked 1400x1400', 'render#1 drawn#1', 'release drawn#1', 'release drawing#1']);
  // The library would not begin on it.
  const refused = library({ manipulate: () => { throw new Error('no such file'); } });
  await assert.rejects(drawWith(refused.lib, 'file:///gone.jpg')(1400, 0.82, 'webp'), /no such file/);
  assert.deepEqual(refused.log, []);
  for (const { log } of [unread, second, ground]) assert.deepEqual(givenBack(log).made, givenBack(log).back);
});

/** A picture written out `chars` letters long. */
const written = (chars: number) => 'A'.repeat(chars);
/** A library whose pictures come out smaller the smaller and the plainer they are asked for. */
const sized = (asked: Asked, n: number, px: number): Saved => ({ uri: `blob:saved-${n}`, base64: written(Math.round(px * px * asked.compress * 0.5)) });

test('through the shared steps: a poster and its small picture, each try drawn afresh and given back', async () => {
  const { lib, log } = library({ save: sized });
  const out = await posterPictures(drawWith(lib, 'file:///picked.jpg'));
  assert.equal(out.ok, true);
  if (!out.ok) return;
  // The first try is too long for a poster, the second is not; the small picture fits at once.
  const head = 'data:image/webp;base64,'.length;
  assert.equal(1400 * 1400 * 0.82 * 0.5 > POSTER_MAX_CHARS, true);
  assert.deepEqual([out.whole.length, out.small.length], [head + 1200 * 1200 * 0.78 * 0.5, head + Math.round(360 * 360 * 0.72 * 0.5)]);
  assert.equal(out.whole.length <= POSTER_MAX_CHARS && out.small.length <= THUMB_MAX_CHARS, true);
  assert.deepEqual(log.filter(line => line.startsWith('manipulate')), [
    'manipulate#1 file:///picked.jpg 1400x1400', 'manipulate#2 file:///picked.jpg 1200x1200', 'manipulate#3 file:///picked.jpg 360x360',
  ]);
  assert.deepEqual(givenBack(log).made, givenBack(log).back);
  assert.equal(givenBack(log).made.length, 6);
});

test('through the shared steps: a browser that writes no WebP gets JPEGs on white, and no address is left', async () => {
  const { lib, log } = library({
    web: true,
    save: (asked, n, px) => {
      if (asked.format === 'WEBP') throw new Error('The browser does not support encoding image/webp');
      return sized(asked, n, px);
    },
  });
  const out = await posterPictures(drawWith(lib, 'blob:picked'));
  assert.equal(out.ok, true);
  if (!out.ok) return;
  assert.equal(out.whole.startsWith('data:image/jpeg;base64,') && out.small.startsWith('data:image/jpeg;base64,'), true);
  // WebP is tried once for each of the two, then left; every JPEG is drawn over white.
  assert.deepEqual(log.filter(line => line.startsWith('save')).map(line => JSON.parse(line.slice(line.indexOf('{'))).format), ['WEBP', 'JPEG', 'JPEG', 'WEBP', 'JPEG']);
  assert.deepEqual(log.filter(line => line.startsWith('extent')), ['extent#2 #ffffff 0,0 1400x1050', 'extent#3 #ffffff 0,0 1200x900', 'extent#5 #ffffff 0,0 360x270']);
  assert.deepEqual(log.filter(line => line.startsWith('forget')), ['forget blob:saved-3', 'forget blob:saved-5', 'forget blob:saved-8']);
  assert.deepEqual(givenBack(log).made, givenBack(log).back);
});

test('through the shared steps: a picture too large however it is written, and one that cannot be read', async () => {
  // Every try of both kinds is made, and each is given back.
  const big = library({ save: () => ({ uri: 'file:///cache/x', base64: written(POSTER_MAX_CHARS) }) });
  assert.deepEqual(await posterPictures(drawWith(big.lib, 'file:///picked.jpg')), { ok: false, why: 'big' });
  assert.equal(big.log.filter(line => line.startsWith('manipulate')).length, 2 * POSTER_TRIES.length);
  assert.deepEqual(givenBack(big.log).made, givenBack(big.log).back);
  // A phone that writes neither kind.
  const neither = library({ save: () => { throw new Error('cannot write'); } });
  assert.deepEqual(await posterPictures(drawWith(neither.lib, 'file:///picked.jpg')), { ok: false, why: 'bad' });
  assert.equal(neither.log.filter(line => line.startsWith('manipulate')).length, 2);
  // What is written is no picture's letters.
  const odd = library({ save: () => ({ uri: 'file:///cache/x', base64: 'not base64!' }) });
  assert.deepEqual(await posterPictures(drawWith(odd.lib, 'file:///picked.jpg')), { ok: false, why: 'bad' });
  assert.equal(odd.log.filter(line => line.startsWith('manipulate')).length, 1);
  // A poster made, and no small picture of it short enough: neither is kept.
  const thumb = library({ save: (asked, n, px) => ({ uri: 'file:///cache/x', base64: written(px > 400 ? 1000 : THUMB_MAX_CHARS) }) });
  assert.deepEqual(await posterPictures(drawWith(thumb.lib, 'file:///picked.jpg')), { ok: false, why: 'big' });
  assert.equal(thumb.log.filter(line => line.startsWith('manipulate')).length, 1 + 2 * THUMB_TRIES.length);
  assert.deepEqual(givenBack(thumb.log).made, givenBack(thumb.log).back);
  // One that cannot be read is thrown on to whoever asked.
  const unread = library({ render: () => { throw new Error('ERR_IMAGE_MANIPULATOR_LOAD'); } });
  await assert.rejects(posterPictures(drawWith(unread.lib, 'file:///picked.txt')), /ERR_IMAGE_MANIPULATOR_LOAD/);
  assert.deepEqual(givenBack(unread.log).back, ['drawing#1']);
});
