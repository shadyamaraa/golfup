import { test } from 'node:test';
import assert from 'node:assert/strict';
import { programWrites } from '@ubgolf/core/coaching-programs';
import {
  joinNote, joinState, joinTrouble, joinedView, type JoinRead, type JoinView, type JoinWhy,
} from '../src/coaching/join-program-model.ts';
import type { Shown } from '../src/coaching/program-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

const ME = 'u_1778000000000_me01';
const BAYAR = 'u_1770000000001_bayar1';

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
});
const KIDS = made('p_kids', { title: 'Хүүхдийн зуны сургалт', options: [{ label: 'Үнэ тохирно', price: 0 }] });
const DRAFT = made('p_draft', { title: 'Ноорог', options: [{ label: '1 сар', price: 350000 }], active: false });
const REQUEST = { option: '1', label: '4 хичээл', price: 480000, at: 1778000001000, note: 'оройн цагаар' };

const WHOLE: JoinRead = { coach: COACH, member: MEMBER, program: BEGIN, request: null };
const deepFreeze = (v: unknown): unknown => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
// Nothing that is handed in is changed: every test here would fail on a rule that wrote into it.
[WHOLE, KIDS, DRAFT, REQUEST].forEach(deepFreeze);

type Ctx = { memberId: string; t: typeof t };
const CTX: Ctx = { memberId: ME, t };
type Asked = { coachId: string; programId: string; choice: Shown | null };
const state = (read: JoinRead, asked: Partial<Asked> = {}, more: Partial<Ctx> = {}) =>
  joinState(read, { coachId: BAYAR, programId: 'p_begin', choice: null, ...asked }, { ...CTX, ...more });
const viewOf = (read: JoinRead, asked: Partial<Asked> = {}, more: Partial<Ctx> = {}): JoinView => {
  const s = state(read, asked, more);
  assert.equal(s.state, 'step');
  if (s.state !== 'step') throw new Error('no step');
  return s.view;
};
const row = (key: string, label: string, sum: number, words: string, on = false, askable = true) => (
  { key, label, price: words, askable, said: `${label}, ${words}`, shown: { key, label, price: sum }, on }
);
const TEN: Shown = { key: '0', label: '10 хичээл', price: 1200000 };
const FOUR: Shown = { key: '1', label: '4 хичээл', price: 480000 };
const TRIAL: Shown = { key: '2', label: 'Туршилтын хичээл', price: 0 };
[TEN, FOUR, TRIAL].forEach(deepFreeze);

// ---- What the step waits for ----

test('an address that is no key names no program to join, whatever has been read', () => {
  for (const id of ['', 'a/b', 'a.b', '#x', '$x', '[x]', 'constructor', 'x'.repeat(65)]) {
    assert.deepEqual(state(WHOLE, { coachId: id }), { state: 'none' }, `coach ${JSON.stringify(id)}`);
    assert.deepEqual(state(WHOLE, { programId: id }), { state: 'none' }, `program ${JSON.stringify(id)}`);
    assert.deepEqual(state({}, { coachId: id }), { state: 'none' });
    assert.deepEqual(state({}, { programId: id }), { state: 'none' });
  }
});

test('nothing is told until the program, its coach, their member\'s record and the member\'s own request have answered', () => {
  assert.deepEqual(state({}), { state: 'reading' });
  for (const key of ['coach', 'member', 'program', 'request'] as const) {
    assert.deepEqual(state({ ...WHOLE, [key]: undefined }), { state: 'reading' }, key);
  }
});

test('no such program to ask about: none kept, one with no name, one whose coach has no member\'s record', () => {
  assert.deepEqual(state({ ...WHOLE, program: null }), { state: 'none' });
  for (const program of ['a program', 7, [BEGIN], { ...BEGIN, title: '' }]) assert.deepEqual(state({ ...WHOLE, program }), { state: 'none' }, JSON.stringify(program).slice(0, 40));
  assert.deepEqual(state({ ...WHOLE, member: null }), { state: 'none' });
});

test('nobody asks to join a program that is not on offer: hidden, or of a coach who is switched off or gone', () => {
  assert.deepEqual(state({ ...WHOLE, program: DRAFT }, { programId: 'p_draft' }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, coach: { ...COACH, active: false } }), { state: 'none' });
  assert.deepEqual(state({ ...WHOLE, coach: null }), { state: 'none' });
});

test('nobody asks to join their own program: told as their own, hidden or not', () => {
  assert.deepEqual(state(WHOLE, {}, { memberId: BAYAR }), { state: 'own' });
  assert.deepEqual(state({ ...WHOLE, program: DRAFT }, { programId: 'p_draft' }, { memberId: BAYAR }), { state: 'own' });
  assert.deepEqual(state({ ...WHOLE, coach: { ...COACH, active: false } }, {}, { memberId: BAYAR }), { state: 'own' });
});

test('a member whose request stands is told what they asked for — whatever has become of the program since', () => {
  assert.deepEqual(state({ ...WHOLE, request: REQUEST }), { state: 'asked', line: 'Та бүртгүүлсэн: 4 хичээл · 480,000₮' });
  assert.deepEqual(state({ ...WHOLE, program: { ...BEGIN, active: false }, request: REQUEST }), { state: 'asked', line: 'Та бүртгүүлсэн: 4 хичээл · 480,000₮' });
  assert.deepEqual(state({ ...WHOLE, request: true }), { state: 'asked', line: 'Та бүртгүүлсэн: —' });
  inEnglish(() => assert.deepEqual(state({ ...WHOLE, request: REQUEST }), { state: 'asked', line: 'You signed up: 4 хичээл · 480,000₮' }));
});

// ---- The step ----

test('the step before a price is chosen: which program and whose, every price, the first there is to ask for, and how many learn on one fee', () => {
  assert.deepEqual(viewOf(WHOLE), {
    title: 'Анхан шатны багц сургалт',
    coach: 'Н. Баярсайхан',
    initials: 'НБ',
    said: 'Анхан шатны багц сургалт, Н. Баярсайхан',
    prices: [row('0', '10 хичээл', 1200000, '1,200,000₮'), row('1', '4 хичээл', 480000, '480,000₮'), row('2', 'Туршилтын хичээл', 0, 'Тохирно')],
    chosen: null,
    first: TEN,
    lost: false,
    people: 'Нэг төлбөрөөр 2 хүртэл хүн хамт суралцана.',
  });
});

test('a price chosen: its row is on, and a press asks for it as it is listed', () => {
  for (const [choice, at] of [[TEN, 0], [FOUR, 1], [TRIAL, 2]] as const) {
    const view = viewOf(WHOLE, { choice });
    assert.deepEqual(view.chosen, choice);
    assert.deepEqual(view.prices.map(p => p.on), [0, 1, 2].map(i => i === at));
    assert.equal(view.lost, false);
    assert.deepEqual(view.first, TEN);
  }
  // What is handed back is the listed price itself, not the choice handed in.
  const mine = { ...FOUR };
  assert.notEqual(viewOf(WHOLE, { choice: mine }).chosen, mine);
});

test('a price that is no longer listed as it was when it was chosen is lost: none is on, and a press asks for nothing', () => {
  const lost = (program: unknown, choice: Shown = FOUR) => {
    const view = viewOf({ ...WHOLE, program }, { choice });
    assert.equal(view.chosen, null);
    assert.equal(view.lost, true);
    assert.deepEqual(view.prices.map(p => p.on), view.prices.map(() => false));
    return view;
  };
  const options = (BEGIN.options as Raw[]);
  // Its amount is another, its name is another, another price stands at its place, its place is empty.
  lost({ ...BEGIN, options: [options[0], { label: '4 хичээл', price: 520000 }, options[2]] });
  lost({ ...BEGIN, options: [options[0], { label: '5 хичээл', price: 480000 }, options[2]] });
  lost({ ...BEGIN, options: [options[1], options[0], options[2]] });
  lost({ ...BEGIN, options: [options[0]] });
  // The same price kept at another place is another price: a request names the place.
  const moved = lost({ ...BEGIN, options: [options[1], options[0]] }, FOUR);
  assert.deepEqual(moved.first, { key: '0', label: '4 хичээл', price: 480000 });
  // A choice of a price that was never listed is lost the same way.
  lost(BEGIN, { key: '5', label: '4 хичээл', price: 480000 });
  lost(BEGIN, { key: '1', label: '4 хичээл', price: 0 });
});

test('a price no request can name is listed, and is none to choose: not the first, and lost when it is the choice', () => {
  // The first is kept with an amount that is not the whole number shown; the second can be asked for.
  const program = { ...BEGIN, options: [{ label: '10 хичээл', price: 1200000.4 }, { label: '4 хичээл', price: 480000 }] };
  const view = viewOf({ ...WHOLE, program });
  assert.deepEqual(view.prices, [row('0', '10 хичээл', 1200000, '1,200,000₮', false, false), row('1', '4 хичээл', 480000, '480,000₮')]);
  assert.deepEqual(view.first, FOUR);
  const chosen = viewOf({ ...WHOLE, program }, { choice: TEN });
  assert.equal(chosen.chosen, null);
  assert.equal(chosen.lost, true);
  assert.deepEqual(chosen.prices.map(p => p.on), [false, false]);
});

test('a program with no price a request can name: the step has nothing to begin with, and nothing is lost', () => {
  const none = viewOf({ ...WHOLE, program: { ...BEGIN, options: [] } });
  assert.deepEqual(none.prices, []);
  assert.equal(none.first, null);
  assert.equal(none.chosen, null);
  assert.equal(none.lost, false);
  const odd = viewOf({ ...WHOLE, program: { ...BEGIN, options: { a: { label: '10 хичээл', price: 1200000 } } } });
  assert.deepEqual(odd.prices, [row('a', '10 хичээл', 1200000, '1,200,000₮', false, false)]);
  assert.equal(odd.first, null);
});

test('a program for one learner says nothing of how many learn together; a coach nobody can name is a dash', () => {
  const view = viewOf({ ...WHOLE, program: KIDS, member: { id: BAYAR } }, { programId: 'p_kids' });
  assert.equal(view.people, '');
  assert.equal(view.coach, '—');
  assert.equal(view.initials, '?');
  assert.equal(view.said, 'Хүүхдийн зуны сургалт, —');
  assert.deepEqual(view.first, { key: '0', label: 'Үнэ тохирно', price: 0 });
});

test('in English: a price to ask about, and how many learn together', () => inEnglish(() => {
  const view = viewOf(WHOLE, { choice: TRIAL });
  assert.equal(view.prices[2].price, 'Ask');
  assert.equal(view.prices[2].said, 'Туршилтын хичээл, Ask');
  assert.equal(view.prices[2].on, true);
  assert.equal(view.people, 'One fee covers up to 2 people learning together.');
}));

// ---- The press, in words ----

test('how the request is answered and how the coach is paid, as the line under the form says it', () => {
  assert.equal(joinNote(t), 'Дасгалжуулагч таны хүсэлтийг хараад тантай холбогдоно. Төлбөрийг дасгалжуулагчид шууд төлнө — аппаар төлөхгүй.');
  inEnglish(() => assert.equal(joinNote(t), 'The coach sees your request and gets in touch. You pay the coach directly — not through the app.'));
});

test('why nothing was asked, as the line over the button says it', () => {
  const said: [JoinWhy, string][] = [
    ['offline', 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.'],
    ['busy', 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.'],
    ['changed', 'Сонгосон үнэ өөрчлөгдсөн байна. Дахин сонгоно уу.'],
    ['asked', 'Та энэ сургалтад бүртгүүлсэн байна.'],
    ['closed', 'Энэ сургалтын бүртгэл хаагдсан байна.'],
    ['not', 'Энэ сургалтын бүртгэл хаагдсан байна.'],
    ['refused', 'Бүртгүүлж чадсангүй. Дахин оролдоно уу'],
  ];
  for (const [why, words] of said) assert.equal(joinTrouble(why, t), words, why);
  inEnglish(() => {
    assert.equal(joinTrouble('changed', t), 'The price you chose has changed. Please choose again.');
    assert.equal(joinTrouble('asked', t), 'You have already signed up for this program.');
    assert.equal(joinTrouble('closed', t), 'This program is no longer taking sign-ups.');
    assert.equal(joinTrouble('refused', t), 'Could not sign up. Please try again');
  });
});

// ---- What was asked, read back ----

test('what a request came to, read back: the program, its coach and the price the request names', () => {
  const view = viewOf(WHOLE, { choice: FOUR });
  assert.deepEqual(joinedView(view, { label: '4 хичээл', price: 480000 }), {
    title: 'Анхан шатны багц сургалт', coach: 'Н. Баярсайхан', initials: 'НБ', what: '4 хичээл · 480,000₮',
    said: 'Анхан шатны багц сургалт, Н. Баярсайхан, 4 хичээл · 480,000₮',
  });
  // A price with no amount is its name alone.
  assert.equal(joinedView(view, { label: 'Туршилтын хичээл', price: 0 }).what, 'Туршилтын хичээл');
});
