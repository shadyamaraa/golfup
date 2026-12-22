import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BANNER_TALLEST, BANNER_WIDEST, MIDDLE, MOST_ADDRESS, MOST_LISTED, MOST_PICTURE, MOST_TITLE,
  bannerCuts, dragged, ifSeen, isUpload, newsDraft, newsForm, newsKey, newsOf, newsRecord, oneLine, overflowOf,
  pictureForm, pictureSrc, plainKey, sameValue, soundLink, soundPicture, sponsorDraft, sponsorOf, sponsorRecord, sponsorCleared, brandDraft, brandOf,
  uploadKB, withItem, type NewsForm, type PictureForm,
} from '../src/model/news.ts';
import { LAST_MOMENT } from '../src/model/course-map.ts';
import { shown } from '../src/model/schedule.ts';

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBw==';
const item = (over: Record<string, unknown> = {}) => ({
  id: 'n_1', title: 'Нээлтийн тэмцээн', imageUrl: 'https://img.example.mn/a.jpg', link: 'https://ubgolf.club/#/tournaments',
  posX: 30, posY: 70, createdAt: 1_765_000_000_000, ...over,
});

test('news/ as the page lists it: every item by the key it stands at, the newest first', () => {
  const raw = {
    n_1: item({ id: 'n_1', title: 'A', createdAt: 100 }),
    n_2: item({ id: 'n_2', title: '  B  ', createdAt: 300 }),
    n_3: item({ id: 'n_3', title: 'C', createdAt: 200 }),
  };
  const { items, total } = newsOf(raw);
  assert.equal(total, 3);
  assert.deepEqual(items.map(n => n.key), ['n_2', 'n_3', 'n_1']);
  assert.deepEqual({ ...items[0], raw: null }, {
    key: 'n_2', title: 'B', image: 'https://img.example.mn/a.jpg', link: 'https://ubgolf.club/#/tournaments',
    posX: 30, posY: 70, createdAt: 300, keyed: true, raw: null,
  });
  assert.equal(items[0].raw, raw.n_2, 'the record itself is kept: a change is held against it');
});

test('an item is known by its key, not by the id its record gives', () => {
  const { items } = newsOf({ here: item({ id: 'elsewhere' }), bare: { title: 'No id', createdAt: 5 } });
  assert.deepEqual(items.map(n => n.key), ['here', 'bare']);
});

test('an item is changed only at a key such as V1 and the console make: letters and figures, _ and -, sixty-four at most', () => {
  for (const key of ['n_1765675800000_a1b2', '-OaBc_123-xyz', 'a', '0', 'мэдээ1', 'k'.repeat(64), newsKey(1_765_800_000_000, 0.123456789)]) assert.equal(plainKey(key), true, key);
  for (const key of [
    '', 'k'.repeat(65), 'constructor', 'toString', '__proto__', 'a b', ' a', 'a ', 'a"b', "a'b", 'a<b', 'a>b', 'a&b', 'a=b', 'a%20b', 'a\\b', 'a`b', 'a\tb', 'a\nb', 'a\u00a0b',
    'a:b', 'a;b', 'a,b', 'a+b', 'a(b)', 'a!b', 'a?b', 'a@b', 'a~b', 'a*b', 'a|b', 'a{b}', 'a^b', '😀', '"><i>',
  ]) assert.equal(plainKey(key), false, JSON.stringify(key));
  const { items } = newsOf({ good: item(), 'a b': item({ createdAt: 3 }), constructor: item({ createdAt: 2 }), ['k'.repeat(65)]: item({ createdAt: 1 }) });
  assert.deepEqual(items.map(n => [n.key.slice(0, 11), n.keyed]), [['good', true], ['a b', false], ['constructor', false], ['kkkkkkkkkkk', false]], 'each is listed all the same');
});

test('items made at one moment, and those that say no moment, stand in the database’s own order', () => {
  const { items } = newsOf({ b: item({ createdAt: 7 }), a: item({ createdAt: 7 }), d: item({ createdAt: undefined }), c: item({ createdAt: 'yesterday' }) });
  assert.deepEqual(items.map(n => n.key), ['b', 'a', 'd', 'c']);
  assert.deepEqual(items.map(n => n.createdAt), [7, 7, 0, 0]);
});

test('whatever stands under news/ is listed, so that it can be seen and deleted: a thing that is no record has empty fields', () => {
  const { items, total } = newsOf({ a: 'a word', b: 12, c: true, d: ['x'], e: {}, f: null, g: undefined, h: item() });
  assert.equal(total, 6);
  assert.deepEqual(items.map(n => n.key), ['h', 'a', 'b', 'c', 'd', 'e']);
  for (const n of items.slice(1)) {
    assert.deepEqual({ ...n, raw: null }, { key: n.key, title: '', image: '', link: '', posX: MIDDLE, posY: MIDDLE, createdAt: 0, keyed: true, raw: null });
  }
  assert.equal(items[1].raw, 'a word');
});

test('a record’s fields are taken as what they are for: text as text, a position from 0 to 100, a moment that is one', () => {
  const read = (over: Record<string, unknown>) => newsOf({ k: item(over) }).items[0];
  for (const title of [12, true, null, ['T'], { toString: () => 'T' }]) assert.equal(read({ title }).title, '', String(title));
  assert.equal(read({ imageUrl: 5 }).image, '');
  assert.equal(read({ link: { href: 'x' } }).link, '');
  assert.equal(read({ imageUrl: '  javascript:alert(1) ' }).image, 'javascript:alert(1)', 'kept as written, sound or not: the form shows it');
  for (const pos of [0, 100, 33.3]) assert.equal(read({ posX: pos }).posX, pos);
  for (const pos of [-1, 100.5, '30', null, Infinity, NaN, true]) {
    assert.equal(read({ posX: pos }).posX, MIDDLE, String(pos));
    assert.equal(read({ posY: pos }).posY, MIDDLE, String(pos));
  }
  for (const at of [1, 1_765_000_000_000, LAST_MOMENT]) assert.equal(read({ createdAt: at }).createdAt, at);
  for (const at of [0, -5, LAST_MOMENT + 1, Infinity, NaN, '1765000000000', null]) assert.equal(read({ createdAt: at }).createdAt, 0, String(at));
});

test('a record’s fields are its own: what it only inherits is not read', () => {
  // As the SDK hands over a record that has a child at «__proto__»: the child becomes the record's prototype.
  const record: Record<string, unknown> = { id: 'a' };
  Object.setPrototypeOf(record, { title: 'inherited', imageUrl: 'https://img.example.mn/x.jpg', link: '#/x', posX: 7, posY: 9, createdAt: 5 });
  assert.equal(record.title, 'inherited');
  assert.deepEqual({ ...newsOf({ a: record }).items[0], raw: null }, { key: 'a', title: '', image: '', link: '', posX: 50, posY: 50, createdAt: 0, keyed: true, raw: null });
  assert.deepEqual({ ...sponsorOf(record), raw: null }, { image: '', link: '', posX: 50, posY: 50, raw: null });
  assert.equal(newsRecord('a', { title: 'T', imageUrl: '', link: '', posX: 50, posY: 50 }, record, 77).createdAt, 77, 'nor is an inherited moment kept');
});

test('news/ that is a list, nothing, or no place at all', () => {
  assert.deepEqual(newsOf([item({ createdAt: 1 }), null, item({ createdAt: 2 })]).items.map(n => n.key), ['2', '0']);
  for (const raw of [null, undefined, 'news', 7, true]) assert.deepEqual(newsOf(raw), { items: [], total: 0 });
  // A name every object answers to is a key like any other where the database gives it.
  const odd = JSON.parse('{"constructor":{"title":"c","createdAt":2},"__proto__":{"title":"p","createdAt":1}}');
  assert.deepEqual(newsOf(odd).items.map(n => [n.key, n.title]), [['constructor', 'c'], ['__proto__', 'p']]);
  // As the SDK's own val() hands over a place that has a child at «__proto__»: that child is the place's prototype, and none of it is an item.
  assert.deepEqual(newsOf(Object.setPrototypeOf({}, { n_9: item({ createdAt: 9 }) })), { items: [], total: 0 });
});

test('the limits themselves, as the README states them', () => {
  assert.deepEqual([MOST_TITLE, MOST_ADDRESS, MOST_PICTURE, MOST_LISTED, MIDDLE], [200, 2000, 1_500_000, 200, 50]);
  assert.deepEqual([BANNER_WIDEST, BANNER_TALLEST], [560, 140]);
});

test('the list is cut at MOST_LISTED, the newest kept; the count is of them all', () => {
  const raw = Object.fromEntries(Array.from({ length: MOST_LISTED + 25 }, (_, i) => [`n_${i}`, item({ createdAt: i + 1 })]));
  const { items, total } = newsOf(raw);
  assert.equal(total, MOST_LISTED + 25);
  assert.equal(items.length, MOST_LISTED);
  assert.equal(items[0].key, `n_${MOST_LISTED + 24}`);
  assert.equal(items.at(-1)!.key, 'n_25');
});

test('the sponsor banner as the page shows it: there is one where a picture is named', () => {
  const raw = { imageUrl: ' https://img.example.mn/s.png ', link: 'https://sponsor.example.mn', posX: 10, posY: 90 };
  assert.deepEqual(sponsorOf(raw), { image: 'https://img.example.mn/s.png', link: 'https://sponsor.example.mn', posX: 10, posY: 90, raw });
  assert.deepEqual(sponsorOf(null), { image: '', link: '', posX: MIDDLE, posY: MIDDLE, raw: null });
  assert.deepEqual(sponsorOf(undefined), { image: '', link: '', posX: MIDDLE, posY: MIDDLE, raw: null });
  assert.equal(sponsorOf({ link: 'https://sponsor.example.mn' }).image, '', 'a link alone is no banner');
  assert.equal(sponsorOf({ imageUrl: 5 }).image, '');
  assert.equal(sponsorOf('a word').raw, 'a word', 'something is stored there: it can be cleared');
});

test('a picture’s address that may be stored: a web address in full, a path of the member site, an uploaded picture', () => {
  for (const ok of [
    'https://img.example.mn/a.jpg', 'http://img.example.mn/a.jpg', 'HTTPS://IMG.EXAMPLE.MN/A.JPG',
    'https://img.example.mn/a(1).jpg?w=1200&h=400#x', 'https://img.example.mn/зураг.jpg', 'https://зураг.мон/a.png',
    'https://127.0.0.1:8080/a.png', '/img/a.jpg', '/a',
    JPEG, 'data:image/png;base64,iVBORw0KGgo=', 'data:image/webp;base64,UklGRg==', 'data:image/gif;base64,R0lGODlh',
  ]) assert.equal(soundPicture(ok), true, ok);
  for (const no of [
    '', ' ', 'a.jpg', 'img/a.jpg', 'www.example.mn/a.jpg', '//img.example.mn/a.jpg', 'ftp://img.example.mn/a.jpg',
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'vbscript:x', 'blob:https://x/y', 'file:///etc/passwd', 'https://', 'https:///a.jpg', 'https:/img.example.mn/a.jpg',
    'https://img.example.mn/a b.jpg', 'https://img.example.mn/a\tb.jpg', 'https://img.example.mn/a\nb.jpg', ' https://img.example.mn/a.jpg',
    "https://img.example.mn/a'.jpg", 'https://img.example.mn/a".jpg', 'https://img.example.mn/a\\b.jpg',
    'https://img.example.mn/<a>.jpg', 'https://img.example.mn/a<.jpg', 'https://img.example.mn/a>.jpg', 'https://img.example.mn/a`.jpg',
    'https://img.example.mn/a​.jpg', 'https://img.example.mn/‮gpj.a', 'https://img.example.mn/a b.jpg', 'https://img.example.mn/a\u0000.jpg', 'https://img.example.mn/\ud800.jpg',
    'https://user@img.example.mn/a.jpg', 'https://user:pass@img.example.mn/a.jpg', 'https://:pass@img.example.mn/a.jpg',
    'https://[::1/a.jpg', 'https://img.example.mn:99999/a.jpg', '#/tournaments', '#/img/a.jpg',
    "/img/a'.jpg", '/img/a b.jpg',
    'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', 'data:image/jpeg,AAAA', 'data:image/jpeg;base64,', 'data:image/jpeg;base64,AA AA',
    "data:image/jpeg;base64,AAAA'", 'data:image/jpeg;base64,AAAA===', 'DATA:image/jpeg;base64,AAAA', 'data:image/JPEG;base64,AAAA', 'data:,x',
    'data:text/html,data:image/png;base64,AAAA', 'data:x;data:image/jpeg;base64,AAAA',
  ]) assert.equal(soundPicture(no), false, JSON.stringify(no));
});

test('a picture’s address has its most letters: a typed one MOST_ADDRESS, an uploaded one MOST_PICTURE', () => {
  const typed = (n: number) => `https://img.example.mn/${'a'.repeat(n - 'https://img.example.mn/'.length)}`;
  assert.equal(soundPicture(typed(MOST_ADDRESS)), true);
  assert.equal(soundPicture(typed(MOST_ADDRESS + 1)), false);
  const head = 'data:image/jpeg;base64,';
  assert.equal(soundPicture(head + 'A'.repeat(MOST_PICTURE - head.length)), true);
  assert.equal(soundPicture(head + 'A'.repeat(MOST_PICTURE - head.length + 1)), false);
});

test('a link that may be stored: a web address in full, a page of the member site, a path of it', () => {
  for (const ok of [
    'https://sponsor.example.mn', 'http://sponsor.example.mn/a?b=1&c=2#d', 'https://ubgolf.club/#/tournament/abc',
    '#/tournaments', '#/tournament/t_1', '/rules.pdf', '/',
  ]) assert.equal(soundLink(ok), true, ok);
  for (const no of [
    '', 'sponsor.example.mn', 'www.sponsor.example.mn', '//sponsor.example.mn', '#top', '#', 'tournaments',
    'javascript:alert(1)', 'data:text/html;base64,PGI+', JPEG, 'mailto:a@example.mn', 'tel:+97699112233', 'ftp://example.mn',
    'https://sponsor.example.mn/a b', "https://sponsor.example.mn/'", 'https://sponsor.example.mn/"', 'https://sponsor.example.mn/<', 'https://sponsor.example.mn/>', 'https://sponsor.example.mn/\\',
    'https://:pass@sponsor.example.mn/', 'https://[::1/', 'https://sponsor.example.mn:99999/',
    'https://ubgolf.club@evil.example/', '#/a b', "#/a'", '/a"b', '#/‮x', `https://sponsor.example.mn/${'a'.repeat(MOST_ADDRESS)}`,
  ]) assert.equal(soundLink(no), false, JSON.stringify(no));
});

test('what the console shows a picture from: the address itself, the member site’s for a path of it, nothing for one that is not sound', () => {
  assert.equal(pictureSrc('https://img.example.mn/a.jpg'), 'https://img.example.mn/a.jpg');
  assert.equal(pictureSrc(JPEG), JPEG);
  assert.equal(pictureSrc('/img/a.jpg'), 'https://ubgolf.club/img/a.jpg');
  for (const no of ['', 'img/a.jpg', 'javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz4=', "https://img.example.mn/a'.jpg"]) assert.equal(pictureSrc(no), null, no);
  assert.equal(isUpload(JPEG), true);
  assert.equal(isUpload('data:text/html,x'), true, 'an upload’s address, sound or not');
  assert.equal(isUpload('https://img.example.mn/a.jpg'), false);
});

test('about how large an uploaded picture is', () => {
  assert.equal(uploadKB(`data:image/jpeg;base64,${'A'.repeat(4096)}`), 3);
  assert.equal(uploadKB(`data:image/jpeg;base64,${'A'.repeat(400_000)}`), 293);
  assert.equal(uploadKB(JPEG), 1, 'never said to be nothing');
  assert.equal(uploadKB(`data:image/png;base64,${'A'.repeat(2040)}`), 1, 'the picture’s own letters are counted, not the words before them');
});

test('the form as it opens: empty for a new item, what is stored for an old one', () => {
  assert.deepEqual(newsForm(null), { title: '', address: '', upload: null, link: '', posX: MIDDLE, posY: MIDDLE });
  const typed = newsOf({ k: item() }).items[0];
  assert.deepEqual(newsForm(typed), {
    title: 'Нээлтийн тэмцээн', address: 'https://img.example.mn/a.jpg', upload: null, link: 'https://ubgolf.club/#/tournaments', posX: 30, posY: 70,
  });
  const uploaded = newsOf({ k: item({ imageUrl: JPEG }) }).items[0];
  assert.deepEqual(pictureForm(uploaded), { address: '', upload: JPEG, link: 'https://ubgolf.club/#/tournaments', posX: 30, posY: 70 });
  // What is stored comes into the form sound or not, to be seen and put right: an upload as an upload, a typed address as typed.
  assert.deepEqual(pictureForm({ image: 'data:text/html;base64,PGI+', link: 'www.example.mn', posX: 1, posY: 2 }), { address: '', upload: 'data:text/html;base64,PGI+', link: 'www.example.mn', posX: 1, posY: 2 });
  assert.deepEqual(pictureForm({ image: 'img/local.jpg', link: '', posX: 1, posY: 2 }), { address: 'img/local.jpg', upload: null, link: '', posX: 1, posY: 2 });
  assert.equal(pictureForm({ image: 'img/a.jpg', link: '', posX: 50, posY: 50 }).address, 'img/a.jpg');
  assert.deepEqual(pictureForm(sponsorOf(null)), { address: '', upload: null, link: '', posX: MIDDLE, posY: MIDDLE });
});

test('the form holds what its fields show: a one-line field drops line breaks', () => {
  const broken = newsOf({ k: item({ title: 'Нээлтийн\nтэмцээн', imageUrl: '/img/a\r\n.jpg', link: '#/tour\rnaments' }) }).items[0];
  const f = newsForm(broken);
  assert.deepEqual([f.title, f.address, f.link], ['Нээлтийнтэмцээн', '/img/a.jpg', '#/tournaments']);
  // So what is stored from it is what was seen in it.
  const d = newsDraft(f);
  assert.ok(d.ok);
  assert.deepEqual([d.value.title, d.value.imageUrl, d.value.link], ['Нээлтийнтэмцээн', '/img/a.jpg', '#/tournaments']);
  assert.equal(oneLine('a\tb c'), 'a\tb c', 'a tab and a space are no line break');
  // The breaks go before the cut: the field holds its most letters of what it shows.
  assert.equal(newsForm(newsOf({ k: item({ title: 'x\n'.repeat(MOST_TITLE) }) }).items[0]).title, 'x'.repeat(MOST_TITLE));
  // An uploaded picture is in no field.
  assert.equal(pictureForm({ image: JPEG, link: '', posX: 50, posY: 50 }).upload, JPEG);
});

test('what is too long for a field is cut for the form, never through a letter written in two', () => {
  const long = newsOf({ k: item({ title: 'a'.repeat(MOST_TITLE + 50), link: `https://x.mn/${'b'.repeat(MOST_ADDRESS)}`, imageUrl: `https://x.mn/${'c'.repeat(MOST_ADDRESS)}` }) }).items[0];
  const f = newsForm(long);
  assert.equal(f.title.length, MOST_TITLE);
  assert.equal(f.link.length, MOST_ADDRESS);
  assert.equal(f.address.length, MOST_ADDRESS);
  const golfers = newsOf({ k: item({ title: `a${'🏌'.repeat(MOST_TITLE)}` }) }).items[0];
  assert.equal(newsForm(golfers).title, `a${'🏌'.repeat((MOST_TITLE - 2) / 2)}`, 'the half golfer at the cut is left out');
});

const form = (over: Partial<NewsForm> = {}): NewsForm => ({
  title: 'Нээлтийн тэмцээн', address: 'https://img.example.mn/a.jpg', upload: null, link: 'https://ubgolf.club/#/tournaments', posX: 30, posY: 70, ...over,
});

test('an item’s form that is sound gives the fields as they are stored', () => {
  assert.deepEqual(newsDraft(form()), {
    ok: true,
    value: { title: 'Нээлтийн тэмцээн', imageUrl: 'https://img.example.mn/a.jpg', link: 'https://ubgolf.club/#/tournaments', posX: 30, posY: 70 },
  });
  assert.deepEqual(newsDraft(form({ title: '  T  ', address: '  /img/a.jpg ', link: ' #/games  ' })), {
    ok: true, value: { title: 'T', imageUrl: '/img/a.jpg', link: '#/games', posX: 30, posY: 70 },
  });
  // A picture and a link need not be.
  assert.deepEqual(newsDraft(form({ address: '', link: '' })), { ok: true, value: { title: 'Нээлтийн тэмцээн', imageUrl: '', link: '', posX: MIDDLE, posY: MIDDLE } });
  // An uploaded picture stands in place of whatever is typed.
  assert.deepEqual(newsDraft(form({ upload: JPEG, address: 'not an address' })), {
    ok: true, value: { title: 'Нээлтийн тэмцээн', imageUrl: JPEG, link: 'https://ubgolf.club/#/tournaments', posX: 30, posY: 70 },
  });
});

test('a position is stored as a whole number from 0 to 100, as V1 rounds it, and as the middle where there is no picture', () => {
  const pos = (posX: number, posY: number, over: Partial<NewsForm> = {}) => {
    const d = newsDraft(form({ posX, posY, ...over }));
    return d.ok ? [d.value.posX, d.value.posY] : null;
  };
  assert.deepEqual(pos(33.4, 66.5), [33, 67]);
  assert.deepEqual(pos(0, 100), [0, 100]);
  assert.deepEqual(pos(-20, 250), [0, 100]);
  assert.deepEqual(pos(NaN, Infinity), [MIDDLE, MIDDLE]);
  assert.deepEqual(pos(10, 90, { address: '' }), [MIDDLE, MIDDLE]);
  assert.deepEqual(pos(10, 90, { address: '', upload: JPEG }), [10, 90]);
});

test('what an item’s form is refused for: no title, a picture or a link that is not sound', () => {
  const errors = (over: Partial<NewsForm>) => { const d = newsDraft(form(over)); return d.ok ? [] : d.errors; };
  assert.deepEqual(errors({ title: '' }), ['title']);
  assert.deepEqual(errors({ title: '   ' }), ['title']);
  assert.deepEqual(errors({ title: 'a'.repeat(MOST_TITLE) }), []);
  assert.deepEqual(errors({ title: 'a'.repeat(MOST_TITLE + 1) }), ['title']);
  assert.deepEqual(errors({ title: ` ${'a'.repeat(MOST_TITLE)} ` }), [], 'counted as it is stored');
  assert.deepEqual(errors({ address: 'www.example.mn/a.jpg' }), ['picture']);
  assert.deepEqual(errors({ address: 'javascript:alert(1)' }), ['picture']);
  assert.deepEqual(errors({ upload: 'data:text/html;base64,PGI+' }), ['upload'], 'an upload that is not sound is named as one');
  assert.deepEqual(errors({ upload: 'data:text/html;base64,PGI+', address: 'https://img.example.mn/a.jpg' }), ['upload'], 'and a sound address typed under it does not stand in for it');
  assert.deepEqual(errors({ link: 'www.example.mn' }), ['link']);
  assert.deepEqual(errors({ link: 'javascript:alert(1)' }), ['link']);
  assert.deepEqual(errors({ title: '', address: 'x', link: 'y' }), ['title', 'picture', 'link']);
});

test('the banner’s form: a picture there must be', () => {
  const banner = (over: Partial<PictureForm> = {}): PictureForm => ({ address: 'https://img.example.mn/s.png', upload: null, link: '', posX: 50, posY: 12.6, ...over });
  assert.deepEqual(sponsorDraft(banner()), { ok: true, value: { imageUrl: 'https://img.example.mn/s.png', link: '', posX: 50, posY: 13 } });
  assert.deepEqual(sponsorDraft(banner({ upload: JPEG, link: ' https://sponsor.example.mn ' })), { ok: true, value: { imageUrl: JPEG, link: 'https://sponsor.example.mn', posX: 50, posY: 13 } });
  assert.deepEqual(sponsorDraft(banner({ address: ' ' })), { ok: false, errors: ['picture-needed'] });
  assert.deepEqual(sponsorDraft(banner({ address: '', link: 'x' })), { ok: false, errors: ['link', 'picture-needed'] });
  assert.deepEqual(sponsorDraft(banner({ address: 'x' })), { ok: false, errors: ['picture'] });
});

test('a new item’s key is in V1’s form', () => {
  assert.equal(newsKey(1_765_800_000_000, 0.123456789), `n_1765800000000_${(0.123456789).toString(36).slice(2, 6)}`);
  assert.match(newsKey(1_765_800_000_000, 0.987654321), /^n_1765800000000_[0-9a-z]{4}$/);
  assert.match(newsKey(1, 0), /^n_1_$/, 'V1’s own form where the chance is nothing');
});

test('the record an item is stored as: V1’s seven fields and no other, its id the key', () => {
  const d = { title: 'T', imageUrl: '/a.jpg', link: '#/games', posX: 1, posY: 2 };
  assert.deepEqual(newsRecord('n_9', d, null, 777), { id: 'n_9', title: 'T', imageUrl: '/a.jpg', link: '#/games', posX: 1, posY: 2, createdAt: 777 });
  // An edit keeps when the item was made, and nothing else of what stood there.
  const seen = { id: 'other', title: 'Old', imageUrl: 'x', link: 'y', posX: 9, posY: 9, createdAt: 123, author: 'somebody', html: '<b>' };
  assert.deepEqual(newsRecord('n_9', d, seen, 777), { id: 'n_9', title: 'T', imageUrl: '/a.jpg', link: '#/games', posX: 1, posY: 2, createdAt: 123 });
  // Where what stood there says no moment, it is made now, as on V1.
  for (const createdAt of [0, -1, 'then', null, undefined, LAST_MOMENT + 1]) assert.equal(newsRecord('k', d, { createdAt }, 777).createdAt, 777, String(createdAt));
  assert.equal(newsRecord('k', d, 'a word', 777).createdAt, 777);
  assert.deepEqual(sponsorRecord({ imageUrl: JPEG, link: '', posX: 50, posY: 13 }), { imageUrl: JPEG, link: '', posX: 50, posY: 13 });
  assert.deepEqual(Object.keys(sponsorRecord({ imageUrl: JPEG, link: '', posX: 50, posY: 13, title: 'no' } as never)), ['imageUrl', 'link', 'posX', 'posY']);
});

test('two values of the database are the same through and through, whatever the order of their keys', () => {
  assert.equal(sameValue(item(), item()), true);
  assert.equal(sameValue({ a: 1, b: { c: [1, 2, { d: 'x' }] } }, { b: { c: [1, 2, { d: 'x' }] }, a: 1 }), true);
  assert.equal(sameValue(null, null), true);
  assert.equal(sameValue('a', 'a'), true);
  assert.equal(sameValue(item(), item({ title: 'Other' })), false);
  assert.equal(sameValue(item(), { ...item(), extra: 1 }), false);
  assert.equal(sameValue({ ...item(), extra: 1 }, item()), false);
  assert.equal(sameValue({ a: 1 }, { b: 1 }), false);
  assert.equal(sameValue({ a: { b: 1 } }, { a: { b: 2 } }), false);
  assert.equal(sameValue([1, 2], [1, 2, 3]), false);
  assert.equal(sameValue(null, {}), false);
  assert.equal(sameValue({}, null), false);
  assert.equal(sameValue(1, '1'), false);
  assert.equal(sameValue(0, false), false);
  assert.equal(sameValue({ a: undefined }, { b: undefined }), false);
  // A name every object answers to is not a key of one that does not hold it.
  assert.equal(sameValue({ toString: 1 }, { valueOf: 1 }), false);
  assert.equal(sameValue({ constructor: Object }, {}), false);
});

test('a change goes in only where the record is still what the page read, or is what was asked already', () => {
  const seen = item();
  const next = newsRecord('n_1', { title: 'New', imageUrl: '', link: '', posX: 50, posY: 50 }, seen, 5);
  const change = ifSeen(seen, next);
  assert.equal(change(item()), next, 'still as read: stored');
  assert.equal(change({ ...next }), next, 'already as asked: left standing');
  assert.equal(change(item({ title: 'Somebody else’s' })), undefined, 'changed meanwhile: nothing stored');
  assert.equal(change(null), undefined, 'deleted meanwhile: not brought back');
  // A new item goes in where nothing stands at its key.
  const add = ifSeen(null, next);
  assert.equal(add(null), next);
  assert.equal(add(undefined), next);
  assert.equal(add({ ...next }), next);
  assert.equal(add(item()), undefined);
  // A delete takes out what is still as read; what is gone already is gone.
  const remove = ifSeen(seen, null);
  assert.equal(remove(item()), null);
  assert.equal(remove(null), null);
  assert.equal(remove(item({ link: '' })), undefined);
  // What the page read as nothing is nothing.
  assert.equal(ifSeen(undefined, next)(null), next);
  assert.equal(ifSeen(seen, undefined)(item()), null);
});

test('news/ as the page holds it, after one item is stored or deleted', () => {
  const raw = { a: item({ title: 'A' }), b: item({ title: 'B' }), c: item({ title: 'C' }) };
  const changed = item({ title: 'B2' });
  assert.deepEqual(Object.entries(withItem(raw, 'b', changed)), [['a', raw.a], ['b', changed], ['c', raw.c]], 'in its place');
  assert.deepEqual(Object.keys(withItem(raw, 'b', null)), ['a', 'c']);
  assert.deepEqual(Object.keys(withItem(raw, 'd', changed)), ['a', 'b', 'c', 'd']);
  assert.deepEqual(Object.keys(withItem(raw, 'd', null)), ['a', 'b', 'c']);
  assert.deepEqual(withItem(null, 'a', changed), { a: changed });
  assert.deepEqual(withItem(null, 'a', null), {});
  assert.deepEqual(withItem([raw.a, raw.b], '1', null), { 0: raw.a });
  assert.equal(raw.b.title, 'B', 'what the page held is not changed');
  // A child that somebody made a bare value stays a child: only nothing takes it away.
  assert.deepEqual(withItem({ a: 1, b: 2 }, 'a', 0), { a: 0, b: 2 });
  assert.deepEqual(withItem({ a: 1 }, 'b', ''), { a: 1, b: '' });
  assert.deepEqual(withItem({ a: 1 }, 'a', false), { a: false });
  assert.deepEqual(withItem({ a: 1 }, 'a', undefined), {});
  const proto = withItem(raw, '__proto__', changed);
  assert.deepEqual(Object.keys(proto), ['a', 'b', 'c', '__proto__']);
  assert.equal(Object.getPrototypeOf(proto), Object.prototype);
  // What a place only inherits is not carried into what the page holds next.
  const under = withItem(Object.setPrototypeOf({ a: raw.a }, { z: raw.c }), 'b', changed);
  assert.deepEqual([Object.keys(under), Object.getPrototypeOf(under), under.z], [['a', 'b'], Object.prototype, undefined]);
});

test('how far a picture that covers a box reaches past it', () => {
  assert.deepEqual(overflowOf(1200, 400, 350, 150), { x: 100, y: 0 });
  assert.deepEqual(overflowOf(1200, 400, 560, 150), { x: 0, y: 560 / 3 - 150 });
  assert.deepEqual(overflowOf(700, 300, 350, 150), { x: 0, y: 0 });
  assert.deepEqual(overflowOf(400, 1200, 350, 150), { x: 0, y: 900 });
  for (const [w, h, bw, bh] of [[0, 400, 350, 150], [1200, 0, 350, 150], [1200, 400, 0, 150], [1200, 400, 350, 0], [NaN, 400, 350, 150], [-1, 400, 350, 150]]) {
    assert.deepEqual(overflowOf(w, h, bw, bh), { x: 0, y: 0 });
  }
});

test('a dragged picture follows the pointer, and its position stays within 0 and 100', () => {
  assert.equal(dragged(50, 10, 100), 40, 'dragged right: more of its left shows');
  assert.equal(dragged(50, -10, 100), 60);
  assert.equal(dragged(50, 25, 200), 37.5);
  assert.equal(dragged(5, 10, 100), 0);
  assert.equal(dragged(95, -10, 100), 100);
  assert.equal(dragged(50, 0, 100), 50);
  // Nothing to drag along a way the picture does not reach past the box.
  for (const over of [0, 0.5, -3, NaN]) assert.equal(dragged(50, 10, over), 50, String(over));
  assert.equal(dragged(50, NaN, 100), 50);
  assert.equal(dragged(50, 1, 1), 0);
});

test('the banner cuts only a picture taller than it is at its widest', () => {
  assert.equal(BANNER_WIDEST / BANNER_TALLEST, 4);
  assert.equal(bannerCuts(1200, 400), true);
  assert.equal(bannerCuts(1200, 301), true);
  assert.equal(bannerCuts(1200, 300), false);
  assert.equal(bannerCuts(1200, 200), false);
  assert.equal(bannerCuts(0, 0), false);
  assert.equal(bannerCuts(NaN, 100), false);
  for (const [w, h] of [[0, 100], [100, 0], [-1200, 400], [1200, -400], [-1200, -400]]) assert.equal(bannerCuts(w, h), false, `${w}x${h}`);
});

test('a list’s cut of a long word takes the length it is given', () => {
  assert.equal(shown('a'.repeat(MOST_TITLE), MOST_TITLE), 'a'.repeat(MOST_TITLE));
  assert.equal(shown('a'.repeat(MOST_TITLE + 1), MOST_TITLE), `${'a'.repeat(MOST_TITLE)}…`);
  assert.equal(shown('abcdef', 3), 'abc…');
});

// ---- «Presented by» ----

test('saving the banner keeps the brand the record has; taking it away leaves the brand alone', () => {
  const brand = { name: 'Khan Bank', logoUrl: JPEG };
  const seen = { imageUrl: JPEG, link: '', posX: 50, posY: 50, brand };
  assert.deepEqual(sponsorRecord({ imageUrl: JPEG, link: '', posX: 10, posY: 20 }, seen), { imageUrl: JPEG, link: '', posX: 10, posY: 20, brand });
  assert.deepEqual(sponsorCleared(seen), { brand });
  assert.equal(sponsorCleared({ imageUrl: JPEG }), null);
});

test('a brand needs a name and a sound logo', () => {
  assert.deepEqual(brandDraft({ name: ' Khan Bank ', upload: null, address: JPEG }), { ok: true, value: { name: 'Khan Bank', logoUrl: JPEG } });
  assert.deepEqual(brandDraft({ name: '', upload: null, address: '' }), { ok: false, errors: ['title', 'picture-needed'] });
  assert.deepEqual(brandDraft({ name: 'x', upload: null, address: 'javascript:1' }), { ok: false, errors: ['picture'] });
  assert.deepEqual(brandOf({ brand: { name: 'A', logoUrl: JPEG } }), { name: 'A', logo: JPEG, onWhite: false, raw: { name: 'A', logoUrl: JPEG } });
  assert.deepEqual(brandOf(null), { name: '', logo: '', onWhite: false, raw: null });
});