import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSTER_MAX_CHARS, programWrites } from '@ubgolf/core/coaching-programs';
import { MOST_LABEL, MOST_NOTICE, MOST_TITLE } from '@ubgolf/core/member-coaching';
import type { PublicMember } from '../src/data/members.ts';
import { programJoined, takeProgramJoined } from '../src/coaching/program-joined.ts';
import {
  POSTER_LOWEST, POSTER_TALLEST, POSTER_WIDEST, askedWords, joinNotice, leaveAskText, leaveNotice, leaveTrouble, peopleLine, posterHeight,
  priceRows, programState, type Ctx, type LeaveWhy, type ProgramRead, type ProgramView,
} from '../src/coaching/program-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

const ME = 'u_1778000000000_me01';
const BAYAR = 'u_1770000000001_bayar1';
const PIC = 'data:image/png;base64,iVBORw0KGgo=';
const POSTER = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';

/** In English for as long as `run` takes, and Mongolian again after it. */
function inEnglish(run: () => void) {
  setLang('en');
  try { run(); } finally { setLang('mn'); }
}

// ---- One coach and their programs, as the database hands them over (the programs of scripts/test-program-joining.mjs) ----

type Raw = Record<string, unknown>;
const COACH = { active: true, bio: 'PGA', place: 'MT Bogd, driving range', price30: 50000, price60: 80000 };
const MEMBER = { id: BAYAR, username: 'bayaraa', firstName: 'Баярсайхан', lastName: 'Нямдорж' };
/** A program as V1's own form saves it (programWrites), with whatever is put in its place. */
const made = (id: string, input: Raw, more: Raw = {}): Raw => ({ ...(Object.values(programWrites(BAYAR, id, input, { now: 1778000000000 }))[0] as Raw), ...more });
const BEGIN = made('p_begin', {
  title: 'Анхан шатны багц сургалт', level: 'beginner', summary: 'Сараар.\nДолоо хоногт 2 удаа.', people: 2,
  options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }, { label: 'Туршилтын хичээл', price: '' }],
}, { hasPoster: true, thumb: PIC });
const KIDS = made('p_kids', { title: 'Хүүхдийн зуны сургалт', options: [{ label: 'Үнэ тохирно', price: 0 }] });
const DRAFT = made('p_draft', { title: 'Ноорог', options: [{ label: '1 сар', price: 350000 }], active: false });
/** A request as it is kept, and the program on the member's own list beside it. */
const REQUEST = { option: '1', label: '4 хичээл', price: 480000, at: 1778000001000, note: 'оройн цагаар' };
const ENTRY = { coachId: BAYAR, programId: 'p_begin', at: 1778000001000 };

const WHOLE: ProgramRead = { coach: COACH, member: MEMBER, program: BEGIN, request: null, entry: null };
const deepFreeze = (v: unknown): unknown => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
// Nothing that is handed in is changed: every test here would fail on a rule that wrote into it.
[WHOLE, KIDS, DRAFT, REQUEST, ENTRY].forEach(deepFreeze);

const CTX: Ctx = { memberId: ME, admin: false, t };
const state = (read: ProgramRead, asked: Partial<{ coachId: string; programId: string }> = {}, more: Partial<Ctx> = {}) =>
  programState(read, { coachId: BAYAR, programId: 'p_begin', ...asked }, { ...CTX, ...more });
const pageOf = (read: ProgramRead, asked: Partial<{ coachId: string; programId: string }> = {}, more: Partial<Ctx> = {}): ProgramView => {
  const s = state(read, asked, more);
  assert.equal(s.state, 'page');
  if (s.state !== 'page') throw new Error('no page');
  return s.page;
};
const row = (key: string, label: string, sum: number, words: string, askable = true) => (
  { key, label, price: words, askable, said: `${label}, ${words}`, shown: { key, label, price: sum } }
);

// ---- What the page waits for ----

test('an address that is no key names no program, whatever has been read', () => {
  for (const id of ['', 'a/b', 'a.b', '#x', '$x', '[x]', 'constructor', 'x'.repeat(65)]) {
    assert.deepEqual(state(WHOLE, { coachId: id }), { state: 'none' }, `coach ${JSON.stringify(id)}`);
    assert.deepEqual(state(WHOLE, { programId: id }), { state: 'none' }, `program ${JSON.stringify(id)}`);
    assert.deepEqual(state({}, { coachId: id }), { state: 'none' });
    assert.deepEqual(state({}, { programId: id }), { state: 'none' });
  }
});

test('nothing is told until the program, its coach, their member\'s record, the member\'s request and their own list have answered', () => {
  assert.deepEqual(state({}), { state: 'reading' });
  for (const key of ['coach', 'member', 'program', 'request', 'entry'] as const) {
    assert.deepEqual(state({ ...WHOLE, [key]: undefined }), { state: 'reading' }, key);
  }
  // Even a program there is none of waits: where the member stands with it decides whether it is shown.
  assert.deepEqual(state({ ...WHOLE, program: null, request: undefined }), { state: 'reading' });
});

test('the poster and the coach\'s number are not waited for', () => {
  assert.equal(state(WHOLE).state, 'page');
  assert.equal(state({ ...WHOLE, poster: undefined, phone: undefined }).state, 'page');
});

test('no such program: none kept, one with no name, one whose coach has no member\'s record, one that is not on offer', () => {
  assert.deepEqual(state({ ...WHOLE, program: null }), { state: 'none' });
  for (const program of ['a program', 7, true, [BEGIN], { ...BEGIN, title: '' }, { ...BEGIN, title: '   ' }, { ...BEGIN, title: 7 }]) {
    assert.deepEqual(state({ ...WHOLE, program }), { state: 'none' }, JSON.stringify(program).slice(0, 40));
  }
  assert.deepEqual(state({ ...WHOLE, member: null }), { state: 'none' });
  // Hidden, or its coach switched off or gone: there for nobody who has not asked.
  assert.deepEqual(state({ ...WHOLE, program: DRAFT }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, coach: { ...COACH, active: false } }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, coach: null }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, coach: 'a coach' }), { state: 'none' });
});

// ---- The page ----

test('a program on offer, to a member: its name, whose it is and for whom, what it says, its prices each by its place, and the way to ask', () => {
  assert.deepEqual(pageOf(WHOLE), {
    own: false,
    hidden: false,
    title: 'Анхан шатны багц сургалт',
    coach: 'Н. Баярсайхан',
    initials: 'НБ',
    coachPage: true,
    level: 'Анхан шат',
    summary: 'Сараар.\nДолоо хоногт 2 удаа.',
    prices: [row('0', '10 хичээл', 1200000, '1,200,000₮'), row('1', '4 хичээл', 480000, '480,000₮'), row('2', 'Туршилтын хичээл', 0, 'Тохирно')],
    askCoach: false,
    people: 'Нэг төлбөрөөр 2 хүртэл хүн хамт суралцана.',
    picture: { whole: null, small: PIC, coming: true },
    asked: null,
    mayAsk: true,
    said: 'Анхан шатны багц сургалт, Анхан шат',
  });
});

test('a program for every level, for one learner, with one price and no poster: nothing is said of what it has none of', () => {
  const page = pageOf({ ...WHOLE, program: KIDS }, { programId: 'p_kids' });
  assert.equal(page.level, '');
  assert.equal(page.summary, '');
  assert.equal(page.people, '');
  assert.equal(page.picture, null);
  assert.equal(page.said, 'Хүүхдийн зуны сургалт');
  assert.deepEqual(page.prices, [row('0', 'Үнэ тохирно', 0, 'Тохирно')]);
  assert.equal(page.mayAsk, true);
  assert.equal(page.askCoach, false);
});

test('what a program says of itself keeps its lines, without the spaces around them and with no more than one empty line between two', () => {
  const page = pageOf({ ...WHOLE, program: { ...BEGIN, summary: '  Сараар.  \r\n\r\n\r\n\r\n   Долоо хоногт 2 удаа.\n' } });
  assert.equal(page.summary, 'Сараар.\n\nДолоо хоногт 2 удаа.');
  assert.equal(pageOf({ ...WHOLE, program: { ...BEGIN, summary: 7 } }).summary, '');
});

test('a coach nobody can name is a dash, and one with a nickname alone goes by it', () => {
  const nameless = pageOf({ ...WHOLE, member: { id: BAYAR } });
  assert.equal(nameless.coach, '—');
  assert.equal(nameless.initials, '?');
  const nick = pageOf({ ...WHOLE, member: { id: BAYAR, username: 'bayaraa' } });
  assert.equal(nick.coach, 'bayaraa');
  assert.equal(nick.initials, 'B');
});

// ---- The picture ----

test('the picture: the small one while the poster is on its way, the poster once it is read, and the small one again for a poster that cannot be read', () => {
  assert.deepEqual(pageOf({ ...WHOLE, poster: undefined }).picture, { whole: null, small: PIC, coming: true });
  assert.deepEqual(pageOf({ ...WHOLE, poster: POSTER }).picture, { whole: POSTER, small: PIC, coming: false });
  assert.deepEqual(pageOf({ ...WHOLE, poster: null }).picture, { whole: null, small: PIC, coming: false });
});

test('the picture: a program with a poster and no small picture keeps the poster\'s room while it is on its way, and has none when it does not come', () => {
  const bare = { ...BEGIN, thumb: null };
  assert.deepEqual(pageOf({ ...WHOLE, program: bare }).picture, { whole: null, small: null, coming: true });
  assert.deepEqual(pageOf({ ...WHOLE, program: bare, poster: POSTER }).picture, { whole: POSTER, small: null, coming: false });
  assert.equal(pageOf({ ...WHOLE, program: bare, poster: null }).picture, null);
});

test('the picture: a program that says it has no poster has none, whatever is kept for it', () => {
  for (const hasPoster of [false, undefined, null, 'true', 1]) {
    assert.equal(pageOf({ ...WHOLE, program: { ...BEGIN, hasPoster }, poster: POSTER }).picture, null, String(hasPoster));
    assert.equal(pageOf({ ...WHOLE, program: { ...BEGIN, hasPoster } }).picture, null, String(hasPoster));
  }
});

test('the picture: what a phone cannot draw — no picture, another kind, one longer than a poster may be — is none', () => {
  const svg = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=';
  for (const poster of [svg, 'https://example.com/a.png', '', 7, { src: POSTER }, [POSTER], `data:image/png;base64,${'A'.repeat(POSTER_MAX_CHARS)}`]) {
    assert.deepEqual(pageOf({ ...WHOLE, poster }).picture, { whole: null, small: PIC, coming: false }, String(poster).slice(0, 30));
  }
  // The longest a poster may be is still one.
  const longest = `data:image/png;base64,${'A'.repeat(POSTER_MAX_CHARS - 22)}`;
  assert.equal(longest.length, POSTER_MAX_CHARS);
  assert.equal(pageOf({ ...WHOLE, poster: longest }).picture?.whole, longest);
  // A small picture a phone cannot draw gives way too.
  assert.deepEqual(pageOf({ ...WHOLE, program: { ...BEGIN, thumb: svg }, poster: POSTER }).picture, { whole: POSTER, small: null, coming: false });
  assert.equal(pageOf({ ...WHOLE, program: { ...BEGIN, thumb: svg }, poster: null }).picture, null);
});

test('the poster\'s box: the picture\'s own shape, never lower than the lowest and never taller than the tallest', () => {
  assert.equal(POSTER_LOWEST, 120);
  assert.equal(POSTER_TALLEST, 1.25);
  assert.equal(POSTER_WIDEST, 420);
  // A shape not known yet, or none: the lowest.
  assert.equal(posterHeight(358, null), 120);
  const none = [
    { width: 0, height: 100 }, { width: 100, height: 0 }, { width: -4, height: 3 }, { width: NaN, height: 3 }, { width: 4, height: NaN },
    { width: Infinity, height: 3 }, { width: 4, height: Infinity }, { width: Infinity, height: Infinity }, { width: '4', height: 3 }, { width: 4, height: '3' }, {},
  ];
  for (const shape of none) assert.equal(posterHeight(358, shape as never), 120, JSON.stringify(shape));
  for (const width of [0, -358, NaN, Infinity, '358', null, undefined]) assert.equal(posterHeight(width as never, { width: 4, height: 3 }), 120, String(width));
  // The picture's own shape, in whole pixels.
  assert.equal(posterHeight(358, { width: 1000, height: 1000 }), 358);
  assert.equal(posterHeight(358, { width: 1600, height: 900 }), 201);
  assert.equal(posterHeight(358, { width: 1080, height: 1350 }), 448);
  // A long strip is no lower than the lowest; a tall poster no taller than a width and a quarter.
  assert.equal(posterHeight(358, { width: 3000, height: 300 }), 120);
  assert.equal(posterHeight(358, { width: 1000, height: 1414 }), 448);
  assert.equal(posterHeight(288, { width: 1000, height: 3000 }), 360);
  assert.equal(posterHeight(420, { width: 1000, height: 1250 }), 525);
  assert.equal(posterHeight(420, { width: 1000, height: 1251 }), 525);
  assert.equal(posterHeight(420, { width: 1000, height: 1249 }), 525);
  assert.equal(posterHeight(420, { width: 1000, height: 1240 }), 521);
});

// ---- Where the member stands with it ----

test('one who asked: what they asked for, what the question about taking it back names — and nothing more to ask', () => {
  const page = pageOf({ ...WHOLE, request: REQUEST, entry: ENTRY });
  assert.deepEqual(page.asked, { line: 'Та бүртгүүлсэн: 4 хичээл · 480,000₮', what: 'Анхан шатны багц сургалт · 4 хичээл · 480,000₮', phone: undefined });
  assert.equal(page.mayAsk, false);
  assert.equal(page.askCoach, false);
  assert.equal(page.own, false);
  // The prices stay listed, as V1 lists them.
  assert.equal(page.prices.length, 3);
});

test('one who asked: the coach\'s number as it is dialled once it is read, none for what is no number', () => {
  const asked = (phone: unknown) => pageOf({ ...WHOLE, request: REQUEST, entry: ENTRY, phone }).asked?.phone;
  assert.equal(asked(undefined), undefined);
  assert.equal(asked('9911-2233'), '99112233');
  assert.equal(asked('+976 9911 2233'), '+97699112233');
  assert.equal(asked(99112233), '99112233');
  for (const none of ['', null, 'call me', '12', 0, -5, 1.5, { n: 1 }]) assert.equal(asked(none), null, JSON.stringify(none));
  // One who has not asked is shown no number, read or not.
  assert.equal(pageOf({ ...WHOLE, phone: '99112233' }).asked, null);
});

test('one who asked for a price with no amount is told its name alone, and one whose request names nothing a dash', () => {
  const line = (request: unknown) => pageOf({ ...WHOLE, request }).asked?.line;
  assert.equal(line({ ...REQUEST, option: '2', label: 'Туршилтын хичээл', price: 0 }), 'Та бүртгүүлсэн: Туршилтын хичээл');
  assert.equal(line({ at: 1 }), 'Та бүртгүүлсэн: —');
  assert.equal(line(true), 'Та бүртгүүлсэн: —');
  assert.equal(line('asked'), 'Та бүртгүүлсэн: —');
  // A name that is no word is none; an amount written out in figures is read as the amount it is.
  assert.equal(line({ ...REQUEST, label: 7, price: '480000' }), 'Та бүртгүүлсэн: — · 480,000₮');
  assert.equal(line({ ...REQUEST, label: 7, price: 'much' }), 'Та бүртгүүлсэн: —');
});

test('one who asked still has the page of a program that was hidden since, or whose coach was switched off: said, with no page of the coach\'s to open', () => {
  const hidden = pageOf({ ...WHOLE, program: { ...BEGIN, active: false }, request: REQUEST, entry: ENTRY });
  assert.equal(hidden.hidden, true);
  assert.equal(hidden.said, 'Анхан шатны багц сургалт, Анхан шат, Нуусан');
  assert.equal(hidden.coachPage, true);
  assert.equal(hidden.mayAsk, false);
  assert.equal(hidden.asked?.line, 'Та бүртгүүлсэн: 4 хичээл · 480,000₮');

  const off = pageOf({ ...WHOLE, coach: { ...COACH, active: false }, request: REQUEST, entry: ENTRY });
  assert.equal(off.hidden, true);
  assert.equal(off.coachPage, false);
  assert.equal(off.asked?.what, 'Анхан шатны багц сургалт · 4 хичээл · 480,000₮');
});

test('its own coach: the ways to change it, and nothing to ask — hidden or not', () => {
  const own = pageOf(WHOLE, {}, { memberId: BAYAR });
  assert.equal(own.own, true);
  assert.equal(own.mayAsk, false);
  assert.equal(own.askCoach, false);
  assert.equal(own.asked, null);
  assert.equal(own.hidden, false);
  const draft = pageOf({ ...WHOLE, program: DRAFT }, { programId: 'p_draft' }, { memberId: BAYAR });
  assert.equal(draft.own, true);
  assert.equal(draft.hidden, true);
  assert.equal(draft.said, 'Ноорог, Нуусан');
  // A coach who is switched off still has the page of their own program.
  assert.equal(pageOf({ ...WHOLE, coach: { ...COACH, active: false } }, {}, { memberId: BAYAR }).hidden, true);
});

test('an admin sees a program that is not on offer, and is offered nothing to ask of it', () => {
  const page = pageOf({ ...WHOLE, program: DRAFT }, { programId: 'p_draft' }, { admin: true });
  assert.equal(page.hidden, true);
  assert.equal(page.mayAsk, false);
  assert.equal(page.askCoach, false);
  assert.equal(page.own, false);
  // One on offer is an admin's to ask to join as it is any member's.
  assert.equal(pageOf(WHOLE, {}, { admin: true }).mayAsk, true);
});

test('where no price is there to ask for, the member is told to ask the coach', () => {
  // None listed: said to everyone, as a program's row says it.
  const none = { ...BEGIN, options: [] };
  for (const [more, read] of [[{}, {}], [{ memberId: BAYAR }, {}], [{ admin: true }, { program: { ...none, active: false } }], [{}, { request: REQUEST, entry: ENTRY }]] as const) {
    const page = pageOf({ ...WHOLE, program: none, ...read }, {}, more);
    assert.deepEqual(page.prices, []);
    assert.equal(page.askCoach, true);
    assert.equal(page.mayAsk, false);
  }
  // Listed, and none of them in a way a request can name: said to the member who would ask.
  const odd = { ...BEGIN, options: { a: { label: '10 хичээл', price: 1200000 }, 1: { label: '4 хичээл', price: 480000.4 } } };
  const page = pageOf({ ...WHOLE, program: odd });
  assert.deepEqual(page.prices, [row('1', '4 хичээл', 480000, '480,000₮', false), row('a', '10 хичээл', 1200000, '1,200,000₮', false)]);
  assert.equal(page.mayAsk, false);
  assert.equal(page.askCoach, true);
  // Not to its coach, not to one who asked, and not of a program that is not on offer.
  assert.equal(pageOf({ ...WHOLE, program: odd }, {}, { memberId: BAYAR }).askCoach, false);
  assert.equal(pageOf({ ...WHOLE, program: odd, request: REQUEST, entry: ENTRY }).askCoach, false);
  assert.equal(pageOf({ ...WHOLE, program: { ...odd, active: false } }, {}, { admin: true }).askCoach, false);
  // One price a request can name is enough.
  const mixed = pageOf({ ...WHOLE, program: { ...BEGIN, options: [{ label: '10 хичээл', price: 1200000.4 }, { label: '4 хичээл', price: 480000 }] } });
  assert.deepEqual(mixed.prices.map(p => p.askable), [false, true]);
  assert.equal(mixed.mayAsk, true);
  assert.equal(mixed.askCoach, false);
});

test('in English: the level, the people, a price to ask about, the request and that it is hidden', () => inEnglish(() => {
  const page = pageOf({ ...WHOLE, program: { ...BEGIN, active: false }, request: REQUEST, entry: ENTRY });
  assert.equal(page.level, 'Beginner');
  assert.equal(page.people, 'One fee covers up to 2 people learning together.');
  assert.equal(page.prices[2].price, 'Ask');
  assert.equal(page.prices[2].said, 'Туршилтын хичээл, Ask');
  assert.equal(page.asked?.line, 'You signed up: 4 хичээл · 480,000₮');
  assert.equal(page.said, 'Анхан шатны багц сургалт, Beginner, Hidden');
}));

// ---- Words the page and the step share ----

test('prices as rows: the amount as the app writes one, «Тохирно» where none is set, and what a request for each names', () => {
  assert.deepEqual(
    priceRows([{ key: '0', label: '1 сар', price: 350000, askable: true }, { key: '4', label: 'Тохиролцоно', price: 0, askable: false }], t),
    [row('0', '1 сар', 350000, '350,000₮'), row('4', 'Тохиролцоно', 0, 'Тохирно', false)],
  );
  assert.deepEqual(priceRows([], t), []);
});

test('what was asked for, as one line: the name and the amount, the name alone with no amount, a dash for no name', () => {
  assert.equal(askedWords('4 хичээл', 480000), '4 хичээл · 480,000₮');
  assert.equal(askedWords('Туршилтын хичээл', 0), 'Туршилтын хичээл');
  assert.equal(askedWords('', 480000), '— · 480,000₮');
  assert.equal(askedWords('', 0), '—');
});

test('how many learn on one fee is said from two up', () => {
  assert.equal(peopleLine(1, t), '');
  assert.equal(peopleLine(0, t), '');
  assert.equal(peopleLine(2, t), 'Нэг төлбөрөөр 2 хүртэл хүн хамт суралцана.');
  assert.equal(peopleLine(10, t), 'Нэг төлбөрөөр 10 хүртэл хүн хамт суралцана.');
  // What is written as no figure from two to ten is one learner (the shared rule).
  for (const people of [0, 1, 11, -2, 'many', null]) {
    assert.equal(pageOf({ ...WHOLE, program: { ...BEGIN, people } }).people, '', String(people));
  }
  assert.equal(pageOf({ ...WHOLE, program: { ...BEGIN, people: 10 } }).people, 'Нэг төлбөрөөр 10 хүртэл хүн хамт суралцана.');
});

// ---- A change, in words ----

test('the question about taking a request back names the program and what was asked', () => {
  assert.equal(leaveAskText('Анхан шатны багц сургалт · 4 хичээл · 480,000₮', t), 'Анхан шатны багц сургалт · 4 хичээл · 480,000₮. Дасгалжуулагчид мэдэгдэл очно.');
  inEnglish(() => assert.equal(leaveAskText('Beginners · 4 lessons · 480,000₮', t), 'Beginners · 4 lessons · 480,000₮. The coach is told.'));
});

const TEMUULEN: PublicMember = { id: ME, username: 'temka', firstName: 'Тэмүүлэн', lastName: 'Бат' };

test('the notice a coach is sent when a member asks to join: V1\'s heading, and who, which program and at which price', () => {
  assert.deepEqual(joinNotice(TEMUULEN, 'Анхан шатны багц сургалт', '4 хичээл', t), {
    title: 'Сургалтад бүртгүүллээ', body: 'Тэмүүлэн Бат · Анхан шатны багц сургалт · 4 хичээл',
  });
  inEnglish(() => assert.equal(joinNotice(TEMUULEN, 'Beginners', '4 lessons', t).title, 'Signed up for a program'));
  // A member with a nickname alone goes by it; one nobody can name is a dash.
  assert.equal(joinNotice({ id: ME, username: 'temka' }, 'A', 'B', t).body, 'temka · A · B');
  assert.equal(joinNotice({ id: ME }, 'A', 'B', t).body, '— · A · B');
});

test('the notice a coach is sent when a member takes a request back: V1\'s heading, and who and which program', () => {
  assert.deepEqual(leaveNotice(TEMUULEN, 'Анхан шатны багц сургалт', t), {
    title: 'Сургалтын бүртгэлээ цуцаллаа', body: 'Тэмүүлэн Бат · Анхан шатны багц сургалт',
  });
  inEnglish(() => assert.equal(leaveNotice(TEMUULEN, 'Beginners', t).title, 'Withdrew from a program'));
});

test('a notice always has room for the program and the price: the longest name is cut before them', () => {
  const long: PublicMember = { id: ME, firstName: 'Э'.repeat(60), lastName: 'Ө'.repeat(60) };
  const title = 'С'.repeat(MOST_TITLE);
  const label = 'Ү'.repeat(MOST_LABEL);
  const joined = joinNotice(long, title, label, t).body;
  assert.equal(Array.from(joined).length, MOST_NOTICE);
  assert.ok(joined.endsWith(` · ${title} · ${label}`));
  assert.ok(joined.startsWith(`${'Э'.repeat(60)} ${'Ө'.repeat(13)} · `));
  const left = leaveNotice(long, title, t).body;
  assert.ok(Array.from(left).length <= MOST_NOTICE);
  assert.ok(left.endsWith(` · ${title}`));
  // A name is cut between letters, never inside one, and loses the space a cut leaves at its end.
  const flags: PublicMember = { id: ME, firstName: '🇲🇳'.repeat(40) };
  assert.ok(Array.from(joinNotice(flags, 'A', 'B', t).body).length <= MOST_NOTICE);
  // Letters that are written in two halves count as one each, and the last of them stands whole.
  const faces: PublicMember = { id: ME, firstName: `Э${'😀'.repeat(79)}` };
  assert.equal(joinNotice(faces, 'A', 'B', t).body, `Э${'😀'.repeat(73)} · A · B`);
  assert.equal(leaveNotice(faces, 'A', t).body, `Э${'😀'.repeat(73)} · A`);
  const spaced: PublicMember = { id: ME, firstName: 'Э'.repeat(73), lastName: 'Ө' };
  assert.equal(joinNotice(spaced, 'A', 'B', t).body, `${'Э'.repeat(73)} · A · B`);
});

test('why a request was not taken back, as the line under its button says it', () => {
  const said: [LeaveWhy, string][] = [
    ['offline', 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.'],
    ['busy', 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.'],
    ['refused', 'Бүртгэлээ цуцалж чадсангүй. Дахин оролдоно уу.'],
    ['not', 'Бүртгэлээ цуцалж чадсангүй. Дахин оролдоно уу.'],
  ];
  for (const [why, words] of said) assert.equal(leaveTrouble(why, t), words, why);
  inEnglish(() => assert.equal(leaveTrouble('refused', t), 'Could not withdraw your request. Try again.'));
});

// ---- Back from the step ----

test('a request just made is remembered once, for the page under the step to begin at its top', () => {
  assert.equal(takeProgramJoined(), false);
  programJoined();
  programJoined();
  assert.equal(takeProgramJoined(), true);
  assert.equal(takeProgramJoined(), false);
});
