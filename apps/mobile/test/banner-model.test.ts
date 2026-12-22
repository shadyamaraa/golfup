import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newsRows } from '../src/club/club-model.ts';
import {
  BANNER_LOWEST, BANNER_TALLEST, MOST_ASKED, MOST_SLIDES, STRIP_SHAPE,
  bannerHeight, bannerSlides, brandOf, coverBox, coverHeight, fromMiddle, joined, nextSlide, ratioOf, sponsorStrip, stripHeight,
} from '../src/home/banner-model.ts';

const SITE = 'https://ubgolf.club';
const UPLOAD = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';

// ---- The news banner ----

test('the banner takes the newest pieces of news, in their order, and no more than six', () => {
  const news = Array.from({ length: 9 }, (_, i) => ({ id: `n_${i + 1}`, title: `Мэдээ ${i + 1}`, createdAt: 100 + i }));
  const slides = bannerSlides(newsRows(news, SITE));
  assert.equal(MOST_SLIDES, 6);
  assert.deepEqual(slides.map(s => s.id), ['n_9', 'n_8', 'n_7', 'n_6', 'n_5', 'n_4']);
});

test('the home asks for the six the banner shows and two more: a record or two among the newest that is no news leaves the banner its six', () => {
  assert.equal(MOST_ASKED, 8);
  // The newest eight by their keys, as the database hands them over; two of them are no news.
  const asked = Array.from({ length: MOST_ASKED }, (_, i) => ({ id: `n_${i + 1}`, title: `Мэдээ ${i + 1}`, createdAt: 100 + i }));
  const odd = asked.map((n, i) => (i === 7 ? { id: n.id, createdAt: n.createdAt } : i === 4 ? { ...n, title: '   ' } : n));
  assert.deepEqual(bannerSlides(newsRows(asked, SITE)).map(s => s.id), ['n_8', 'n_7', 'n_6', 'n_5', 'n_4', 'n_3']);
  assert.deepEqual(bannerSlides(newsRows(odd, SITE)).map(s => s.id), ['n_7', 'n_6', 'n_4', 'n_3', 'n_2', 'n_1']);
});

test('the banner: fewer pieces than the most are all taken, and none makes none', () => {
  const rows = newsRows([{ id: 'n_1', title: 'Нэг', createdAt: 1 }, { id: 'n_2', title: 'Хоёр', createdAt: 2 }], SITE);
  assert.deepEqual(bannerSlides(rows), rows);
  assert.deepEqual(bannerSlides([]), []);
});

test('the banner: a slide carries the title, the picture, the link and the part of the picture to show', () => {
  const [slide] = bannerSlides(newsRows([{ id: 'n_1', title: ' Хаврын цом ', imageUrl: UPLOAD, link: '#/tournaments', posX: 20, posY: 80, createdAt: 1 }], SITE));
  assert.deepEqual(slide, { id: 'n_1', title: 'Хаврын цом', image: UPLOAD, link: 'https://ubgolf.club/#/tournaments', posX: 20, posY: 80 });
});

test('the banner is 16 to 9 of the phone\'s width, in whole points', () => {
  assert.equal(bannerHeight(390), 219);
  assert.equal(bannerHeight(375), 211);
  assert.equal(bannerHeight(360), 203);   // 202.5 goes up
  assert.equal(bannerHeight(320), 180);
  assert.equal(bannerHeight(430), 242);
});

test('the banner is never lower than its lowest nor taller than its tallest', () => {
  assert.equal(BANNER_LOWEST, 160);
  assert.equal(BANNER_TALLEST, 280);
  assert.equal(bannerHeight(280), 160);   // 157.5 by its shape
  assert.equal(bannerHeight(284), 160);
  assert.equal(bannerHeight(285), 160);
  assert.equal(bannerHeight(286), 161);
  assert.equal(bannerHeight(497), 280);
  assert.equal(bannerHeight(498), 280);
  assert.equal(bannerHeight(768), 280);
  assert.equal(bannerHeight(1366), 280);
});

test('the banner has a height before the phone has said how wide it is', () => {
  for (const width of [0, -5, NaN, Infinity, -Infinity]) assert.equal(bannerHeight(width), 160, String(width));
});

test('the pieces take the banner in turn, and after the last the first again', () => {
  assert.equal(nextSlide(0, 3), 1);
  assert.equal(nextSlide(1, 3), 2);
  assert.equal(nextSlide(2, 3), 0);
  assert.equal(nextSlide(0, 1), 0);
  assert.equal(nextSlide(0, 0), 0);
  assert.equal(nextSlide(5, 2), 0);       // the news grew shorter under it
});

test('a title: a number and the ending after its hyphen stay on one line', () => {
  const J = '\u2060';
  assert.equal(joined('Хаврын нээлтийн тэмцээн 5-р сарын 23-нд болно'), `Хаврын нээлтийн тэмцээн 5-${J}р сарын 23-${J}нд болно`);
  assert.equal(joined('Талбайн засвар: 10–18-р нүх 6-р сарын 1-нд хаалттай'), `Талбайн засвар: 10–18-${J}р нүх 6-${J}р сарын 1-${J}нд хаалттай`);
  assert.equal(joined('Round 2-nd, 18\u2010р нүх'), `Round 2-${J}nd, 18\u2010${J}р нүх`);
});

test('a title: every other hyphen is left as written, and nothing else is changed', () => {
  // A dash that is no hyphen («2026–Улаанбаатар») begins no ending: a line may end at it.
  for (const title of ['M-CUP 2026', '2026-12-17', 'U-18 сургалт', 'Sky Resort – UB Golf', '10–18 нүх', '2026–Улаанбаатар', '18—р', 'Оноо -3', '5 - р', '', 'Мэдээ']) {
    assert.equal(joined(title), title, title);
  }
  // What was set in draws nothing: taken out again, the title is the one written.
  const written = 'Хаврын нээлтийн тэмцээн 5-р сарын 23-нд болно';
  assert.equal(joined(written).replaceAll('\u2060', ''), written);
  assert.equal(joined(joined(written)), joined(written));
});

// ---- A picture in a box that is not its own shape ----

test('a picture of the box\'s own shape fills it exactly, wherever the admin set it', () => {
  for (const [x, y] of [[50, 50], [0, 0], [100, 100], [30, 70]]) {
    assert.deepEqual(coverBox(390, 219.375, 16 / 9, x, y), { left: 0, top: 0, width: 390, height: 219.375 });
  }
});

test('a picture wider than the box is as tall as the box and cut at the sides, by the part chosen', () => {
  // 3 to 1 in a box 400 by 200: drawn 600 wide, 200 of it past the box.
  assert.deepEqual(coverBox(400, 200, 3, 50, 50), { left: -100, top: 0, width: 600, height: 200 });
  assert.deepEqual(coverBox(400, 200, 3, 0, 50), { left: 0, top: 0, width: 600, height: 200 });
  assert.deepEqual(coverBox(400, 200, 3, 100, 50), { left: -200, top: 0, width: 600, height: 200 });
  assert.deepEqual(coverBox(400, 200, 3, 25, 0), { left: -50, top: 0, width: 600, height: 200 });
  // How far down it was set changes nothing: nothing is cut there.
  assert.deepEqual(coverBox(400, 200, 3, 25, 100), { left: -50, top: 0, width: 600, height: 200 });
});

test('a picture taller than the box is as wide as the box and cut at the top and the bottom, by the part chosen', () => {
  // A square in a box 400 by 100: drawn 400 tall, 300 of it past the box.
  assert.deepEqual(coverBox(400, 100, 1, 50, 50), { left: 0, top: -150, width: 400, height: 400 });
  assert.deepEqual(coverBox(400, 100, 1, 50, 0), { left: 0, top: 0, width: 400, height: 400 });
  assert.deepEqual(coverBox(400, 100, 1, 50, 100), { left: 0, top: -300, width: 400, height: 400 });
  assert.deepEqual(coverBox(400, 100, 1, 0, 20), { left: 0, top: -60, width: 400, height: 400 });
});

test('a picture always covers its box: no edge of the box is left bare', () => {
  for (const [w, h] of [[390, 219], [320, 180], [768, 280], [390, 109], [320, 89]]) {
    for (const ratio of [0.2, 0.5, 1, 4 / 3, 16 / 9, 3, 3.58, 6, 12]) {
      for (const x of [0, 13, 50, 87, 100]) {
        for (const y of [0, 13, 50, 87, 100]) {
          const b = coverBox(w, h, ratio, x, y);
          const say = `${w}x${h} ratio ${ratio} at ${x},${y}`;
          assert.ok(b.left <= 0 && b.top <= 0, `${say}: starts inside the box`);
          assert.ok(b.left + b.width >= w - 1e-9 && b.top + b.height >= h - 1e-9, `${say}: ends inside the box`);
          assert.ok(Math.abs(b.width / b.height - ratio) < 1e-9, `${say}: out of shape`);
          assert.ok(Math.abs(b.width - w) < 1e-9 || Math.abs(b.height - h) < 1e-9, `${say}: larger than it need be`);
        }
      }
    }
  }
});

test('from the middle: only when both ways are the middle', () => {
  assert.equal(fromMiddle(50, 50), true);
  assert.equal(fromMiddle(50, 49), false);
  assert.equal(fromMiddle(51, 50), false);
  assert.equal(fromMiddle(0, 0), false);
});

test('a picture\'s shape from the sizes a phone tells, and none from sizes that tell nothing', () => {
  assert.equal(ratioOf(1200, 300), 4);
  assert.equal(ratioOf(300, 1200), 0.25);
  assert.equal(ratioOf(1, 1), 1);
  for (const [w, h] of [[0, 100], [100, 0], [-1, 100], [100, -1], [NaN, 100], [100, NaN], [Infinity, 100], [100, Infinity], ['1200', 300], [1200, null], [undefined, undefined]]) {
    assert.equal(ratioOf(w, h), null, `${String(w)} x ${String(h)}`);
  }
  // Sizes so far apart that their shape is no number at all.
  assert.equal(ratioOf(Number.MAX_VALUE, Number.MIN_VALUE), null);
  assert.equal(ratioOf(Number.MIN_VALUE, Number.MAX_VALUE), null);
});

// ---- The sponsor's strip ----

test('the sponsor\'s banner as it is kept: its picture, its link, the part to show', () => {
  assert.deepEqual(
    sponsorStrip({ imageUrl: 'https://example.com/banner.jpg', link: 'https://example.com', posX: 10, posY: 90 }, SITE),
    { image: 'https://example.com/banner.jpg', link: 'https://example.com', posX: 10, posY: 90 },
  );
  assert.deepEqual(sponsorStrip({ imageUrl: UPLOAD }, SITE), { image: UPLOAD, link: null, posX: 50, posY: 50 });
  assert.deepEqual(
    sponsorStrip({ imageUrl: ' /img/sponsor.png ', link: '#/services' }, SITE),
    { image: 'https://ubgolf.club/img/sponsor.png', link: 'https://ubgolf.club/#/services', posX: 50, posY: 50 },
  );
});

test('no banner: nothing kept, no picture named, or a picture a phone cannot draw', () => {
  for (const raw of [
    null, undefined, '', 'https://example.com/banner.jpg', 42, true, [], {},
    { link: 'https://example.com' },
    { imageUrl: '' }, { imageUrl: '   ' }, { imageUrl: null }, { imageUrl: 42 }, { imageUrl: {} },
    { imageUrl: 'javascript:alert(1)' },
    { imageUrl: 'data:image/svg+xml;base64,AAAA' },
    { imageUrl: 'data:text/html;base64,AAAA' },
    ['https://example.com/banner.jpg'],
    // A list is no record, whatever it carries.
    Object.assign([], { imageUrl: 'https://example.com/banner.jpg' }),
  ]) assert.equal(sponsorStrip(raw, SITE), null, JSON.stringify(raw));
});

test('the banner\'s link that is no address is left out, and the banner still shows', () => {
  for (const link of ['javascript:alert(1)', UPLOAD, 'tel:99112233', '', 42, null, {}]) {
    assert.deepEqual(sponsorStrip({ imageUrl: UPLOAD, link }, SITE), { image: UPLOAD, link: null, posX: 50, posY: 50 }, String(link));
  }
});

test('the banner goes by what the record itself says, and by nothing a record inherits', () => {
  const inherits = Object.create({ imageUrl: 'https://example.com/banner.jpg', link: 'https://example.com' });
  assert.equal(sponsorStrip(inherits, SITE), null);
  const half = Object.assign(Object.create({ link: 'https://example.com', posX: 0 }), { imageUrl: UPLOAD });
  assert.deepEqual(sponsorStrip(half, SITE), { image: UPLOAD, link: null, posX: 50, posY: 50 });
});

test('the banner\'s position is the middle where the record gives none that is sound', () => {
  const at = (posX: unknown, posY: unknown) => {
    const strip = sponsorStrip({ imageUrl: UPLOAD, posX, posY }, SITE);
    return [strip?.posX, strip?.posY];
  };
  assert.deepEqual(at(0, 100), [0, 100]);
  assert.deepEqual(at(33.3, 66.6), [33.3, 66.6]);
  assert.deepEqual(at(-0.1, 100.1), [50, 50]);
  assert.deepEqual(at('10', NaN), [50, 50]);
});

test('the strip: a flat banner is shown whole, in its own shape at the phone\'s width', () => {
  assert.equal(stripHeight(390, 6), 65);
  assert.equal(stripHeight(390, 4), 98);     // 97.5 goes up
  assert.equal(stripHeight(320, 4), 80);
  assert.equal(stripHeight(390, 12), 33);    // 32.5 goes up
  assert.equal(stripHeight(360, 7), 51);     // 51.43 goes down
});

test('the strip: a banner taller than the design\'s is cut to the design\'s', () => {
  assert.equal(STRIP_SHAPE, 3.58);
  assert.equal(stripHeight(390, STRIP_SHAPE), 109);
  assert.equal(stripHeight(390, 3), 109);    // 130 by its own shape
  assert.equal(stripHeight(390, 1), 109);
  assert.equal(stripHeight(390, 0.5), 109);
  assert.equal(stripHeight(358, 2), 100);
  assert.equal(stripHeight(320, 1), 89);
  assert.equal(stripHeight(768, 1), 215);
});

test('the strip: a picture whose shape nobody can say is given the tallest place a strip takes', () => {
  assert.equal(stripHeight(390, null), 109);
  assert.equal(stripHeight(320, null), 89);
  for (const ratio of [0, -1, NaN, Infinity]) assert.equal(stripHeight(390, ratio), 109, String(ratio));
});

test('the strip is never no height at all', () => {
  assert.equal(stripHeight(390, 5000), 1);
  assert.equal(stripHeight(1, null), 1);
  assert.equal(stripHeight(0, null), 1);
});

test('the strip\'s picture, drawn by its shape, fills the strip exactly where it is shown whole', () => {
  // A banner 4 to 1 on a phone 390 wide: the strip is 98 tall (97.5 by the shape), and the picture covers it.
  const height = stripHeight(390, 4);
  const b = coverBox(390, height, 4, 50, 50);
  assert.equal(height, 98);
  assert.ok(b.left <= 0 && b.top <= 0 && b.left + b.width >= 390 && b.top + b.height >= height);
  assert.ok(b.width - 390 <= 2 && b.height - height <= 2, 'no more than a rounding is cut');
});

test('the sponsor cover is its picture\'s own height, between a quarter of the width and 16 to 9', () => {
  assert.equal(coverHeight(390, 16 / 9), 219);   // a cover-shaped picture: the whole of it
  assert.equal(coverHeight(390, 1), 219);        // a square one: cut to 16 to 9
  assert.equal(coverHeight(390, 1200 / 300), 98); // a flat 4:1 banner: whole, 98 tall
  assert.equal(coverHeight(390, 10), 98);        // flatter still: cut to 4:1
  assert.equal(coverHeight(390, 2), 195);        // between: its own height
  assert.equal(coverHeight(390, null), 219);     // shape unknown: the tallest
  assert.equal(coverHeight(390, 0), 219);
  assert.equal(coverHeight(390, Number.NaN), 219);
  assert.equal(coverHeight(390, Number.POSITIVE_INFINITY), 219);
});

// ---- «Presented by» ----

test('the brand is its logo: none kept, or a logo a phone cannot draw, is no brand', () => {
  assert.equal(brandOf(null, SITE), null);
  assert.equal(brandOf({ imageUrl: 'https://x.mn/a.jpg' }, SITE), null);
  assert.equal(brandOf({ brand: { name: 'Khan Bank' } }, SITE), null);
  assert.equal(brandOf({ brand: { name: 'Khan Bank', logoUrl: 'javascript:alert(1)' } }, SITE), null);
});

test('the brand gives its logo and its name, the name trimmed and cut to forty letters', () => {
  assert.deepEqual(brandOf({ brand: { name: '  Khan Bank ', logoUrl: 'https://x.mn/logo.png' } }, SITE), { logo: 'https://x.mn/logo.png', name: 'Khan Bank', onWhite: false });
  assert.deepEqual(brandOf({ brand: { logoUrl: UPLOAD } }, SITE), { logo: UPLOAD, name: '', onWhite: false });
  assert.equal(brandOf({ brand: { name: 'x'.repeat(60), logoUrl: UPLOAD } }, SITE)?.name.length, 40);
});