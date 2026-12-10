// packages/core/src/program-joining.js — a program's own page, a request to
// join it and that request taken back, apart from any screen. V1's page
// (src/coaching-program-page.js: renderProgramPage, joinDialog;
// src/store.js: enrollInProgram, leaveProgram; src/app.js: coachNotify)
// still carries these rules inline, around the shapes of
// coaching-programs.js; the V2 app runs them from here. So this file keeps
// V1's own lines as they stood on 2026-12-10 — who is shown a program and
// what its page offers them, what a request to join writes and what taking
// it back does, and the notices — and holds the shared rules to them. The
// first test reads V1's three files and fails when one of those lines is no
// longer there: whoever changed it carries the change into the shared file,
// and into the lines kept here.
//
// Nothing here touches a database: a tree in memory stands in for it, with
// the refusals of the database's that these two writes can meet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyWrites, isCoach } from '../packages/core/src/coaching.js';
import {
  MAX_OPTIONS, POSTER_MAX_CHARS, enrollKey, enrollWrites, optionList, programWrites, unenrollWrites,
} from '../packages/core/src/coaching-programs.js';
import { MOST_NOTE } from '../packages/core/src/lesson-booking.js';
import { MOST_LABEL, MOST_NOTICE, programPrice, soundPrograms } from '../packages/core/src/member-coaching.js';
import { MOST_SUMMARY, joinProgram, leaveProgram, programPage, soundPoster } from '../packages/core/src/program-joining.js';

// ---- V1's own lines, as its three files had them on 2026-12-10 ----

/** renderProgramPage: what it makes of what it read; null where it says «Ийм сургалт олдсонгүй». */
function v1Page({ coaches, coach, program, mine, coachId, me }) {
  const own = me.id === coachId;
  const open = !!program && program.active === true && isCoach(coaches, coachId);
  if (!program || !program.title || !coach || !(open || own || mine || me.role === 'admin')) return null;
  const options = optionList(program);
  const people = Number(program.people) || 1;
  // The block under the prices: the coach's own links, what the member asked for, or «Бүртгүүлэх».
  const action = own ? 'own' : mine ? 'mine' : open ? 'join' : '';
  return { own, open, options, people, action, poster: !!program.hasPoster, hidden: !open, level: program.level && program.level !== 'all' ? program.level : '' };
}

/** joinDialog, «Бүртгүүлэх», over store.enrollInProgram: the write, what the member is told, what the coach is sent (the words by their keys). */
async function v1Join(io, { coachId, id, me, program, index, note, now }) {
  const option = optionList(program)[index];
  if (!option) return { toast: null };
  try {
    const writes = enrollWrites(coachId, id, me.id, program, index, note, now);
    if (!writes) throw Object.assign(new Error('This program has no such price'), { code: 'OPTION' });
    await io.write(writes);
  } catch {
    return { toast: 'cpJoinFailed' };
  }
  io.notify(coachId, { title: 'cpNtfJoined', who: me.id, program: program.title, label: option.label, link: '#/coaching/me' });
  return { toast: 'cpJoined' };
}

/** «Бүртгэлээ цуцлах», over store.leaveProgram. */
async function v1Leave(io, { coachId, id, me, program }) {
  try {
    await io.write(unenrollWrites(coachId, id, me.id));
  } catch {
    return { toast: 'coCancelFailed' };
  }
  io.notify(coachId, { title: 'cpNtfLeft', who: me.id, program: program.title, link: '#/coaching/me' });
  return { toast: 'cpLeft' };
}

// ---- A club's programs ----

const NOW = new Date(2026, 4, 15, 13, 30).getTime();
const ME = 'u_1778000000000_me01';
const OTHER = 'u_1778000000009_other';
const HELD = 'u_1778000000011_held1';
const BAYAR = 'u_1770000000001_bayar1';
const OFF = 'u_1770000000003_off003';
const ADMIN = 'admin_uid';
const PIC = 'data:image/png;base64,iVBORw0KGgo=';

const COACH = { active: true, bio: 'PGA-ийн гишүүн.', place: 'MT Bogd, driving range', price30: 50000, price60: 80000 };
const COACH_OFF = { active: false, place: 'Sky Resort', price30: 40000, price60: 70000 };
/** A program as V1's own form saves it (programWrites), with whatever is put in its place. */
const made = (id, input, more = {}) => ({ ...Object.values(programWrites(BAYAR, id, input, { now: 1778000000000 }))[0], ...more });
const BEGIN = made('p_begin', {
  title: 'Анхан шатны багц сургалт', level: 'beginner', summary: 'Сараар.\nДолоо хоногт 2 удаа.', people: 2,
  options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }, { label: 'Туршилтын хичээл', price: '' }],
}, { hasPoster: true, thumb: PIC });
const KIDS = made('p_kids', { title: 'Хүүхдийн зуны сургалт', options: [{ label: 'Үнэ тохирно', price: 0 }] });
const DRAFT = made('p_draft', { title: 'Ноорог', options: [{ label: '1 сар', price: 350000 }], active: false });
const PROGRAMS = { [BAYAR]: { p_begin: BEGIN, p_kids: KIDS, p_draft: DRAFT }, [OFF]: { p_old: made('p_old', { title: 'Хуучин', options: [{ label: '1 сар', price: 100000 }] }) } };
const USERS = {
  [ME]: { id: ME, name: 'Тэмүүлэн', role: 'user', status: 'active' },
  [OTHER]: { id: OTHER, name: 'Саруул', role: 'user', status: 'active' },
  [HELD]: { id: HELD, name: 'Түр', role: 'user', status: 'hold' },
  [BAYAR]: { id: BAYAR, name: 'Баярсайхан', role: 'user', status: 'active' },
  [OFF]: { id: OFF, name: 'Отгон', role: 'user', status: 'active' },
  [ADMIN]: { id: ADMIN, name: 'Admin', role: 'admin', status: 'active' },
};
/** A request as it is kept, and the member's list entry beside it. */
const REQUEST = { option: '1', label: '4 хичээл', price: 480000, at: 1778000001000, note: 'оройн цагаар' };
const ENTRY = (coachId, id) => ({ coachId, programId: id, at: 1778000001000 });

const deepFreeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
[COACH, COACH_OFF, PROGRAMS, USERS, REQUEST].forEach(deepFreeze);

/** The club as the database keeps it. */
const club = (more = {}) => ({
  users: USERS,
  coaches: { [BAYAR]: COACH, [OFF]: COACH_OFF },
  coachPrograms: PROGRAMS,
  ...more,
});
/** The club with the member's request for the second price of the first program standing. */
const joined = (more = {}) => club({
  coachEnrollments: { [BAYAR]: { p_begin: { [ME]: REQUEST } } },
  playerPrograms: { [ME]: { [enrollKey(BAYAR, 'p_begin')]: ENTRY(BAYAR, 'p_begin') } },
  ...more,
});

/** The page of the first program for the member, with whatever is put in its place. */
const page = (more = {}) => programPage({
  coach: COACH, hasMember: true, program: BEGIN, request: null, coachId: BAYAR, programId: 'p_begin', memberId: ME, admin: false, ...more,
});
const row = (key, label, price, askable = true) => ({ key, label, price, askable });

/**
 * A database in memory: the tree, every write and notice it was sent, and
 * what the database holds these two writes to — who may leave a request
 * and for what, that the request and the member's list go together, and
 * that a request names a price as it is kept. `as` is the member the phone
 * is signed in as. `refuse` turns away every write it answers true for,
 * whatever it is.
 */
function database(start, { as = ME, refuse = () => false } = {}) {
  const db = { tree: JSON.parse(JSON.stringify(start)), writes: [], refused: [], notices: [] };
  const at = (tree, path) => path.split('/').reduce((node, key) => (node && typeof node === 'object' && Object.hasOwn(node, key) ? node[key] : null), tree);
  const only = (value, names) => Object.keys(value).every(k => names.includes(k));
  const why = (writes) => {
    const before = db.tree;
    const after = applyWrites(before, writes);
    const admin = at(before, `users/${as}/role`) === 'admin';
    for (const [path, value] of Object.entries(writes)) {
      const asking = /^coachEnrollments\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(path);
      const listing = /^playerPrograms\/([^/]+)\/([^/]+)$/.exec(path);
      if (asking) {
        const [, coachId, id, playerId] = asking;
        const entry = `playerPrograms/${playerId}/${coachId}_${id}`;
        if (value !== null) {
          if (as !== playerId || playerId === coachId) return 'not theirs to ask';
          if (!at(before, `users/${as}`) || at(before, `users/${as}/status`) === 'hold') return 'no member, or one on hold';
          if (at(before, `coachPrograms/${coachId}/${id}/active`) !== true) return 'not published';
          if (at(before, `coaches/${coachId}/active`) !== true) return 'the coach is switched off';
          if (at(after, entry) === null) return 'not on their list';
          if (typeof value !== 'object' || !['option', 'label', 'price', 'at'].every(k => Object.hasOwn(value, k))) return 'not a whole request';
          if (!only(value, ['option', 'label', 'price', 'at', 'note'])) return 'more than a request holds';
          if (typeof value.option !== 'string' || !/^[0-5]$/.test(value.option)) return 'no such place';
          if (typeof value.label !== 'string' || value.label.length > 40 || typeof value.price !== 'number' || typeof value.at !== 'number') return 'not a request';
          if (Object.hasOwn(value, 'note') && (typeof value.note !== 'string' || value.note.length > 300)) return 'not a note';
          const kept = at(before, `coachPrograms/${coachId}/${id}/options/${value.option}`);
          if (!kept || value.label !== kept.label || value.price !== kept.price) return 'not the price as it is kept';
        } else {
          if (at(before, path) === null) return 'no request to take back';
          if (as !== playerId && as !== coachId && !admin) return 'not theirs to take back';
          if (at(after, entry) !== null) return 'still on their list';
        }
      } else if (listing) {
        const [, playerId, key] = listing;
        if (value !== null) {
          if (as !== playerId) return 'not their list';
          if (typeof value !== 'object' || !['coachId', 'programId', 'at'].every(k => Object.hasOwn(value, k)) || !only(value, ['coachId', 'programId', 'at'])) return 'not an entry';
          if (typeof value.coachId !== 'string' || typeof value.programId !== 'string' || typeof value.at !== 'number') return 'not an entry';
          if (key !== `${value.coachId}_${value.programId}`) return 'under another key';
          if (at(after, `coachEnrollments/${value.coachId}/${value.programId}/${playerId}`) === null) return 'listed with no request';
        } else {
          const had = at(before, path);
          if (had === null) return 'no entry to take off';
          if (as !== playerId && as !== had.coachId && !admin) return 'not theirs to take off';
          if (at(after, `coachEnrollments/${had.coachId}/${had.programId}/${playerId}`) !== null) return 'the request still stands';
        }
      } else {
        return 'no place of these two writes';
      }
    }
    return null;
  };
  db.io = {
    write: async (writes) => {
      const refusal = refuse(writes, db) ? 'switched to refuse' : why(writes);
      if (refusal) { db.refused.push({ writes, refusal }); throw Object.assign(new Error('PERMISSION_DENIED'), { code: 'PERMISSION_DENIED' }); }
      db.writes.push(writes);
      db.tree = applyWrites(db.tree, writes);
    },
    sendNotice: (memberId, notice) => { db.notices.push({ to: memberId, notice }); },
    // V1's ctx.notify, which this file keeps by its keys.
    notify: (memberId, what) => { db.notices.push({ to: memberId, what }); },
  };
  return db;
}

const NOTICE = { title: 'Сургалтад бүртгүүллээ', body: 'Тэмүүлэн · Анхан шатны багц сургалт · 4 хичээл' };
/** The member asks to join the first program at its second price, with whatever is put in its place. */
const join = (db, more = {}) => joinProgram({
  io: db.io, coach: COACH, hasMember: true, program: BEGIN, request: null, coachId: BAYAR, programId: 'p_begin', memberId: ME,
  shown: { key: '1', label: '4 хичээл', price: 480000 }, note: '', now: NOW, notice: NOTICE, ...more,
});
const LEFT = { title: 'Сургалтын бүртгэлээ цуцаллаа', body: 'Тэмүүлэн · Анхан шатны багц сургалт' };
/** The member takes that request back, with whatever is put in its place. */
const leave = (db, more = {}) => leaveProgram({
  io: db.io, request: REQUEST, entry: ENTRY(BAYAR, 'p_begin'), coachId: BAYAR, programId: 'p_begin', memberId: ME, notice: LEFT, ...more,
});
const settle = () => new Promise(resolve => setImmediate(resolve));
const REQUEST_AT = `coachEnrollments/${BAYAR}/p_begin/${ME}`;
const ENTRY_AT = `playerPrograms/${ME}/${enrollKey(BAYAR, 'p_begin')}`;

// ---- V1's lines are still V1's ----

test('V1 still has the lines kept here', () => {
  const flat = (s) => s.replace(/\s+/g, ' ');
  const file = (name) => flat(readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'));
  const kept = {
    'coaching-program-page.js': [
      'const [coaches, coach, program, mine] = await Promise.all([ store.loadCoaches(), store.loadUserById(coachId), store.loadCoachProgram(coachId, id), store.loadMyEnrollment(coachId, id, me.id), ]);',
      'const own = me.id === coachId;',
      'const open = !!program && program.active === true && isCoach(coaches, coachId);',
      "if (!program || !program.title || !coach || !(open || own || mine || me.role === 'admin')) {",
      "return nothing(ctx, '#/coaching', t('cpNotFound'));",
      'const options = optionList(program);',
      'const people = Number(program.people) || 1;',
      "<b>${t('cpYouJoined').replace('{o}', esc(mine.label) + (mine.price ? ' · ' + money(mine.price) : ''))}</b>",
      "<span>${t('cpCoachWillCall')}${coach.phone ? ` <a href=\"tel:${esc(coach.phone)}\">${esc(coach.phone)}</a>` : ''}</span>",
      "<button class=\"btn btn-outline btn-sm\" id=\"cp-leave\" style=\"margin-top:10px;\">${t('cpLeave')}</button>`",
      ": open ? `<button class=\"btn btn-primary\" id=\"cp-join\" style=\"margin-top:14px;width:100%;justify-content:center;\">${t('cpJoin')}</button>` : '';",
      "${program.hasPoster ? `<button type=\"button\" class=\"cp-poster\" id=\"cp-poster\" aria-label=\"${esc(program.title)}\">${",
      "<a href=\"#/coaching/c/${encodeURIComponent(coachId)}\" class=\"cp-coach\">${esc(fullName(coach))}</a>",
      "${program.level && program.level !== 'all' ? `<span class=\"cp-pill\">${esc(levelText(program.level))}</span>` : ''}",
      "${open ? '' : `<span class=\"cp-pill off\">${t('cpHidden')}</span>`}",
      "${program.summary ? `<p class=\"co-bio\">${esc(program.summary)}</p>` : ''}",
      "<input type=\"radio\" name=\"cp-opt\" value=\"${i}\" ${i === 0 ? 'checked' : ''} ${own || mine || !open ? 'disabled' : ''} />",
      "<span>${esc(o.label)}</span><b>${priceText(o.price)}</b>",
      "${people > 1 ? `<p class=\"co-hint\" style=\"margin-top:8px;\">${t('cpPeople').replace('{n}', people)}</p>` : ''}",
      'store.loadCoachPoster(coachId, id).then((src) => {',
      'if (!ctx.alive() || !box || !validImageData(src)) return;',
      "const index = Number(view.querySelector('input[name=\"cp-opt\"]:checked')?.value || 0);",
      'joinDialog(ctx, { coachId, id, coach, program, option: options[index], index, done: again });',
      "if (!confirm(t('cpLeaveConfirm'))) return;",
      'try { await store.leaveProgram(coachId, id, me.id); } catch (err) {',
      "ctx.showToast(t('coCancelFailed'), 'error');",
      "ctx.showToast(t('cpLeft'), 'success');",
      "ctx.notify(coachId, t('cpNtfLeft'), `${fullName(me)} · ${program.title}`, '#/coaching/me');",
      'if (!option) return;',
      "<input type=\"text\" id=\"cp-note\" maxlength=\"300\" placeholder=\"${esc(t('cpNotePh'))}\" />",
      "<p class=\"co-pay-note\">${t('cpJoinHint')} ${t('coPayNote')}</p>",
      "await store.enrollInProgram(coachId, id, me.id, program, index, modal.querySelector('#cp-note').value);",
      "ctx.showToast(t('cpJoinFailed'), 'error');",
      "ctx.showToast(t('cpJoined'), 'success');",
      "ctx.notify(coachId, t('cpNtfJoined'), `${fullName(me)} · ${program.title} · ${option.label}`, '#/coaching/me');",
    ],
    'store.js': [
      'export const loadCoachProgram = (coachId, id) => coachingReadOr(`coachPrograms/${coachId}/${id}`, null);',
      'export const loadCoachPoster = (coachId, id) => coachingReadOr(`coachPosters/${coachId}/${id}`, null);',
      'export const loadMyEnrollment = (coachId, id, playerId) => coachingReadOr(`coachEnrollments/${coachId}/${id}/${playerId}`, null);',
      "export async function enrollInProgram(coachId, id, playerId, program, index, note) { const writes = enrollWrites(coachId, id, playerId, program, index, note); if (!writes) throw Object.assign(new Error('This program has no such price'), { code: 'OPTION' }); await coachingWrite(writes); }",
      'export async function leaveProgram(coachId, id, playerId) { await coachingWrite(unenrollWrites(coachId, id, playerId)); }',
    ],
    'app.js': [
      "function coachNotify(memberId, title, body, link = '#/coaching') { if (!memberId || memberId === currentUser?.id) return; store.saveNotification(memberId, { type: 'tn_sched', kind: 'coach', title, body, link })",
    ],
  };
  for (const [name, lines] of Object.entries(kept)) {
    const text = file(name);
    for (const line of lines) assert.ok(text.includes(flat(line)), `${name} no longer has: ${line}`);
  }
});

// ---- The page ----

test('a program on offer, as a member meets it', () => {
  assert.deepEqual(page(), {
    own: false, open: true, listed: true,
    title: 'Анхан шатны багц сургалт', level: 'beginner', summary: 'Сараар.\nДолоо хоногт 2 удаа.', people: 2, poster: true, thumb: PIC,
    options: [row('0', '10 хичээл', 1200000), row('1', '4 хичээл', 480000), row('2', 'Туршилтын хичээл', 0)],
    asked: null, mayAsk: true,
  });
  // What V1's page makes of the same.
  const v1 = v1Page({ coaches: { [BAYAR]: COACH }, coach: USERS[BAYAR], program: BEGIN, mine: null, coachId: BAYAR, me: USERS[ME] });
  assert.deepEqual(v1, { own: false, open: true, options: optionList(BEGIN), people: 2, action: 'join', poster: true, hidden: false, level: 'beginner' });
  assert.deepEqual(page().options.map(o => ({ label: o.label, price: o.price })), v1.options);
});

test('who is shown a program, and what the page offers each: as V1', () => {
  const cases = [
    // [what is put in place of the page's, the member looking, V1's own request]
    [{}, ME, null],
    [{ request: REQUEST }, ME, REQUEST],
    [{ memberId: BAYAR }, BAYAR, null],
    [{ memberId: ADMIN, admin: true }, ADMIN, null],
    [{ program: DRAFT, programId: 'p_draft' }, ME, null],
    [{ program: DRAFT, programId: 'p_draft', request: REQUEST }, ME, REQUEST],
    [{ program: DRAFT, programId: 'p_draft', memberId: BAYAR }, BAYAR, null],
    [{ program: DRAFT, programId: 'p_draft', memberId: ADMIN, admin: true }, ADMIN, null],
    [{ coach: COACH_OFF, coachId: OFF, program: PROGRAMS[OFF].p_old, programId: 'p_old' }, ME, null],
    [{ coach: COACH_OFF, coachId: OFF, program: PROGRAMS[OFF].p_old, programId: 'p_old', request: REQUEST }, ME, REQUEST],
    [{ coach: COACH_OFF, coachId: OFF, program: PROGRAMS[OFF].p_old, programId: 'p_old', memberId: OFF }, OFF, null],
    [{ coach: COACH_OFF, coachId: OFF, program: PROGRAMS[OFF].p_old, programId: 'p_old', memberId: ADMIN, admin: true }, ADMIN, null],
    [{ coach: null }, ME, null],
    [{ coach: null, request: REQUEST }, ME, REQUEST],
    [{ hasMember: false }, ME, null],
    [{ hasMember: false, request: REQUEST }, ME, REQUEST],
    [{ program: null }, ME, null],
    [{ program: null, request: REQUEST }, ME, REQUEST],
    [{ program: { ...BEGIN, title: '' } }, ME, null],
    [{ program: { ...BEGIN, title: '' }, memberId: BAYAR }, BAYAR, null],
  ];
  for (const [more, who, mine] of cases) {
    const input = { coach: COACH, hasMember: true, program: BEGIN, coachId: BAYAR, ...more };
    const v1 = v1Page({
      coaches: input.coach ? { [input.coachId]: input.coach } : {}, coach: input.hasMember ? USERS[input.coachId] : null, program: input.program, mine,
      coachId: input.coachId, me: USERS[who],
    });
    const ours = page(more);
    const name = JSON.stringify({ ...more, program: more.program ? more.program.title : more.program });
    assert.equal(ours === null, v1 === null, name);
    if (!ours) continue;
    assert.equal(ours.own, v1.own, name);
    assert.equal(ours.open, v1.open, name);
    assert.equal(ours.own ? 'own' : ours.asked ? 'mine' : ours.mayAsk ? 'join' : '', v1.action, name);
    assert.equal(ours.poster, v1.poster, name);
    assert.equal(ours.level === 'all' ? '' : ours.level, v1.level, name);
    assert.equal(ours.people, v1.people, name);
  }
});

test('a program hidden, or of a coach switched off, is there for its coach, an admin and a member who asked', () => {
  assert.equal(page({ program: DRAFT, programId: 'p_draft' }), null);
  const hidden = page({ program: DRAFT, programId: 'p_draft', request: REQUEST });
  assert.deepEqual([hidden.open, hidden.listed, hidden.mayAsk, hidden.asked], [false, true, false, { label: '4 хичээл', price: 480000 }]);
  const own = page({ program: DRAFT, programId: 'p_draft', memberId: BAYAR });
  assert.deepEqual([own.own, own.open, own.mayAsk], [true, false, false]);
  const admin = page({ program: DRAFT, programId: 'p_draft', memberId: ADMIN, admin: true });
  assert.deepEqual([admin.own, admin.open, admin.mayAsk], [false, false, false]);
  // An admin is one only where the caller says so, and nothing else stands for it.
  for (const not of [undefined, null, 1, 'true', {}]) assert.equal(page({ program: DRAFT, programId: 'p_draft', admin: not }), null);

  // A coach switched off: their published program is on offer to nobody.
  const off = { coach: COACH_OFF, coachId: OFF, program: PROGRAMS[OFF].p_old, programId: 'p_old' };
  assert.equal(page(off), null);
  const asked = page({ ...off, request: REQUEST });
  assert.deepEqual([asked.open, asked.listed, asked.mayAsk], [false, false, false]);
  // On offer, an admin and the coach themselves see it as any member does — but nobody asks to join their own.
  assert.equal(page({ memberId: ADMIN, admin: true }).mayAsk, true);
  assert.deepEqual([page({ memberId: BAYAR }).own, page({ memberId: BAYAR }).mayAsk], [true, false]);
});

test('no program to show: no key, no title, no coach with a member\'s record', () => {
  for (const more of [
    { coachId: '' }, { coachId: 'a/b' }, { coachId: '__proto__' }, { coachId: 'constructor' }, { coachId: 7 }, { coachId: null },
    { programId: '' }, { programId: 'p/x' }, { programId: 'toString' }, { programId: undefined },
    { hasMember: false }, { hasMember: undefined }, { hasMember: 1 }, { hasMember: 'yes' },
    { program: null }, { program: undefined }, { program: 'Сургалт' }, { program: [] }, { program: 5 }, { program: { ...BEGIN, title: '   ' } },
    { program: { ...BEGIN, title: 12 } }, { program: { ...BEGIN, title: null } },
  ]) {
    assert.equal(page({ ...more, request: REQUEST, admin: true }), null, JSON.stringify(more));
  }
});

test('what a program says of itself is read as far as it can be', () => {
  const read = (more) => page({ program: { ...BEGIN, ...more } });
  // Its name and its level, as a row of the lists reads them.
  assert.equal(read({ title: `  ${'У'.repeat(100)}  ` }).title, 'У'.repeat(80));
  for (const level of ['all', 'beginner', 'intermediate', 'advanced']) assert.equal(read({ level }).level, level);
  for (const level of [undefined, null, '', 'pro', 3, {}, ['beginner']]) assert.equal(read({ level }).level, 'all');
  // What it says of itself: as written, lines and all; no space around it; a thousand letters at most.
  assert.equal(read({ summary: '  Эхний мөр\n\nХоёр дахь  ' }).summary, 'Эхний мөр\n\nХоёр дахь');
  assert.equal(read({ summary: 'а'.repeat(MOST_SUMMARY + 50) }).summary.length, MOST_SUMMARY);
  assert.equal(Array.from(read({ summary: '🏌️'.repeat(MOST_SUMMARY) }).summary).length, MOST_SUMMARY);
  // The thousand is the database's own figure for it.
  const rules = readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8');
  const kept = /"summary":\s*\{\s*"\.validate":\s*"newData\.isString\(\) && newData\.val\(\)\.length <= (\d+)"/.exec(rules.slice(rules.indexOf('"coachPrograms"')));
  assert.equal(Number(kept[1]), MOST_SUMMARY);
  for (const summary of [undefined, null, 7, {}, ['x'], true]) assert.equal(read({ summary }).summary, '');
  // How many learn on one fee: a whole number from two to ten, or one.
  for (const [people, n] of [[1, 1], [2, 2], [10, 10], ['3', 3], [2.4, 2], [2.5, 3], [10.4, 10]]) assert.equal(read({ people }).people, n, String(people));
  for (const people of [0, -3, 11, 10.5, 1e9, Infinity, NaN, undefined, null, '', 'олон', {}, [4], true]) assert.equal(read({ people }).people, 1, String(people));
  // A poster only where the program says in so many words that it has one.
  assert.equal(read({ hasPoster: true }).poster, true);
  for (const hasPoster of [false, undefined, null, 1, 'true', {}]) assert.equal(read({ hasPoster }).poster, false);
  // The small picture as it is kept, where it is no longer than one may be.
  assert.equal(read({ thumb: PIC }).thumb, PIC);
  for (const thumb of [undefined, null, 5, {}, `data:image/png;base64,${'A'.repeat(60000)}`]) assert.equal(read({ thumb }).thumb, null);
});

test('the prices, each by the place it is kept at', () => {
  const read = (options) => page({ program: { ...BEGIN, options } }).options;
  // A list as V1's form saves it.
  assert.deepEqual(read([{ label: 'А', price: 100 }, { label: 'Б', price: 0 }]), [row('0', 'А', 100), row('1', 'Б', 0)]);
  // A list the database handed back with a place emptied, and the map it makes of one.
  assert.deepEqual(read([{ label: 'А', price: 100 }, null, { label: 'В', price: 300 }]), [row('0', 'А', 100), row('2', 'В', 300)]);
  assert.deepEqual(read({ 0: { label: 'А', price: 100 }, 3: { label: 'Г', price: 400 } }), [row('0', 'А', 100), row('3', 'Г', 400)]);
  // A row with no name is no price (V1), and the place after it is still its own.
  assert.deepEqual(read([{ label: '  ', price: 100 }, { price: 200 }, { label: 'В', price: 300 }, 'x', 7, ['Д']]), [row('2', 'В', 300)]);
  // The name without the space around it, forty letters of it; the amount whole, and nought for none.
  assert.deepEqual(read([{ label: `  ${'Я'.repeat(60)}`, price: 100 }]), [row('0', 'Я'.repeat(MOST_LABEL), 100, false)]);
  assert.deepEqual(read([{ label: '  Сар ', price: 100.4 }, { label: 'Улирал' }]), [row('0', 'Сар', 100, false), row('1', 'Улирал', 0, false)]);
  // Six at most: the first six that have a name.
  const many = Array.from({ length: 9 }, (_, i) => (i === 1 ? null : { label: `Үнэ ${i}`, price: 1000 * i }));
  assert.deepEqual(read(many).map(o => o.key), ['0', '2', '3', '4', '5', '6']);
  assert.equal(read(many).length, MAX_OPTIONS);
  // The same of a map, in the order the database hands its keys over.
  const mapped = Object.fromEntries(many.map((o, i) => [`k${i}`, o]));
  assert.deepEqual(read(mapped).map(o => o.key), ['k0', 'k2', 'k3', 'k4', 'k5', 'k6']);
  assert.deepEqual(read({ ...Object.fromEntries(many.slice(2, 8).map((o, i) => [String(i), o])) }).map(o => o.askable), [true, true, true, true, true, true]);
  // None to ask for outside the six places, or where the amount is not the whole number shown.
  assert.deepEqual(read(many).map(o => o.askable), [true, true, true, true, true, false]);
  assert.deepEqual(read({ a: { label: 'А', price: 100 }, 10: { label: 'Б', price: 100 }, '05': { label: 'В', price: 100 } }).map(o => [o.key, o.askable]),
    [['10', false], ['a', false], ['05', false]]);
  for (const price of ['100', 100.5, -5, 2e12, NaN, Infinity, null, undefined, {}, [100], true]) {
    assert.equal(read([{ label: 'А', price }])[0].askable, false, String(price));
  }
  assert.deepEqual(read([{ label: 'А', price: '100' }, { label: 'Б', price: 100.5 }, { label: 'В', price: -5 }]).map(o => o.price), [100, 101, 0]);
  // Nor under a name longer than a request carries — the name as it is kept, with the space around it.
  const named = (label) => read([{ label, price: 100 }])[0];
  assert.deepEqual(named('Я'.repeat(MOST_LABEL)), row('0', 'Я'.repeat(MOST_LABEL), 100, true));
  assert.deepEqual(named('Я'.repeat(MOST_LABEL + 1)), row('0', 'Я'.repeat(MOST_LABEL), 100, false));
  assert.deepEqual(named(` ${'Я'.repeat(MOST_LABEL - 1)}`), row('0', 'Я'.repeat(MOST_LABEL - 1), 100, true));
  assert.deepEqual(named(` ${'Я'.repeat(MOST_LABEL)}`), row('0', 'Я'.repeat(MOST_LABEL), 100, false));
  assert.deepEqual(named(`${'Я'.repeat(MOST_LABEL)} `), row('0', 'Я'.repeat(MOST_LABEL), 100, false));
  // No prices at all, or what is no list of them.
  for (const options of [undefined, null, [], {}, 'x', 7, true]) assert.deepEqual(read(options), []);
  assert.equal(page({ program: { ...BEGIN, options: [] } }).mayAsk, false);
  assert.equal(page({ program: { ...BEGIN, options: [{ label: 'А', price: '100' }] } }).mayAsk, false);
});

test('the prices are the rows a list\'s price line is read from', () => {
  const shapes = [
    BEGIN.options, KIDS.options, [], null, 'x',
    [{ label: 'А', price: 100 }, null, { label: 'В', price: 300 }],
    { 0: { label: 'А', price: 100 }, 3: { label: 'Г', price: 400 }, x: { label: 'Д', price: 50 } },
    [{ label: '  ', price: 100 }, { price: 200 }, { label: 'В', price: '300' }, 'x'],
    Array.from({ length: 9 }, (_, i) => ({ label: `Үнэ ${i}`, price: 1000 * (9 - i) })),
    [{ label: 'А', price: -1 }, { label: 'Б', price: 99.5 }, { label: `${'Я'.repeat(60)}`, price: 2e12 }],
  ];
  for (const options of shapes) {
    const program = { ...BEGIN, options };
    const listed = soundPrograms({ [BAYAR]: { p: program } })[BAYAR].p;
    assert.deepEqual(page({ program }).options.map(o => ({ label: o.label, price: o.price })), listed.options);
    // And so the page's cheapest price is the row's.
    const prices = page({ program }).options.map(o => o.price).filter(p => p > 0);
    assert.equal(prices.length ? Math.min(...prices) : 0, programPrice(listed).amount);
  }
});

test('what the member asked for, as the request says it', () => {
  assert.deepEqual(page({ request: REQUEST }).asked, { label: '4 хичээл', price: 480000 });
  assert.equal(page({ request: REQUEST }).mayAsk, false);
  // A request with no price set, one with a name too long, one with neither.
  assert.deepEqual(page({ request: { option: '2', label: 'Туршилтын хичээл', price: 0, at: 1 } }).asked, { label: 'Туршилтын хичээл', price: 0 });
  assert.deepEqual(page({ request: { label: `  ${'Я'.repeat(60)}`, price: '250000.4' } }).asked, { label: 'Я'.repeat(MOST_LABEL), price: 250000 });
  assert.deepEqual(page({ request: { at: 1 } }).asked, { label: '', price: 0 });
  assert.deepEqual(page({ request: { label: 7, price: -5 } }).asked, { label: '', price: 0 });
  // Whatever is kept there is a request standing (V1: whatever is not nothing).
  for (const request of [true, false, 0, '', 'yes', 5, [], [REQUEST]]) {
    assert.deepEqual(page({ request }).asked, { label: '', price: 0 }, JSON.stringify(request));
    assert.equal(page({ request }).mayAsk, false);
  }
  for (const request of [null, undefined]) assert.equal(page({ request }).asked, null);
});

test('a poster as it is kept', () => {
  assert.equal(soundPoster(PIC), PIC);
  const most = `data:image/jpeg;base64,${'A'.repeat(POSTER_MAX_CHARS - 23)}`;
  assert.equal(most.length, POSTER_MAX_CHARS);
  assert.equal(soundPoster(most), most);
  assert.equal(soundPoster(`${most}A`), null);
  for (const raw of [undefined, null, '', 5, {}, [PIC], true]) assert.equal(soundPoster(raw), null);
});

// ---- Asking to join ----

test('asking to join: one write to two places, the very record V1 writes', async () => {
  const db = database(club());
  assert.deepEqual(await join(db, { note: '  оройн цагаар  ' }), { ok: true, key: '1', label: '4 хичээл', price: 480000 });
  // V1's own write for the same press.
  assert.deepEqual(db.writes, [enrollWrites(BAYAR, 'p_begin', ME, BEGIN, 1, '  оройн цагаар  ', NOW)]);
  assert.deepEqual(db.tree.coachEnrollments[BAYAR].p_begin[ME], { option: '1', label: '4 хичээл', price: 480000, at: NOW, note: 'оройн цагаар' });
  assert.deepEqual(db.tree.playerPrograms[ME], { [enrollKey(BAYAR, 'p_begin')]: { coachId: BAYAR, programId: 'p_begin', at: NOW } });
  await settle();
  assert.deepEqual(db.notices, [{ to: BAYAR, notice: { type: 'tn_sched', kind: 'coach', title: NOTICE.title, body: NOTICE.body, link: '#/coaching/me' } }]);

  // V1, by its own lines, on the same club: the same tree, the same coach told.
  const v1 = database(club());
  assert.deepEqual(await v1Join(v1.io, { coachId: BAYAR, id: 'p_begin', me: USERS[ME], program: BEGIN, index: 1, note: '  оройн цагаар  ', now: NOW }), { toast: 'cpJoined' });
  assert.deepEqual(v1.tree, db.tree);
  assert.deepEqual(v1.notices.map(n => [n.to, n.what.title, n.what.link]), [[BAYAR, 'cpNtfJoined', '#/coaching/me']]);
});

test('every price of every program V1\'s form made is asked for as V1 asks for it', async () => {
  for (const [id, program] of Object.entries(PROGRAMS[BAYAR])) {
    if (!program.active) continue;
    const shown = page({ program, programId: id }).options;
    assert.deepEqual(shown.map(o => o.key), optionList(program).map((_, i) => String(i)));
    for (const [index, option] of shown.entries()) {
      for (const note of ['', 'x', ' Ням гарагт ']) {
        const db = database(club());
        const out = await join(db, { program, programId: id, shown: { key: option.key, label: option.label, price: option.price }, note });
        assert.deepEqual(out, { ok: true, key: option.key, label: option.label, price: option.price });
        assert.deepEqual(db.writes, [enrollWrites(BAYAR, id, ME, program, index, note, NOW)]);
      }
    }
  }
});

test('a price is asked for by the place it is kept at', async () => {
  // A program whose second place was emptied: its third price is kept at «2».
  const holed = { ...BEGIN, options: [BEGIN.options[0], null, BEGIN.options[2]] };
  const tree = club({ coachPrograms: { [BAYAR]: { p_begin: holed } } });
  const db = database(tree);
  assert.deepEqual(page({ program: holed }).options.map(o => o.key), ['0', '2']);
  assert.equal((await join(db, { program: holed, shown: { key: '2', label: 'Туршилтын хичээл', price: 0 } })).ok, true);
  assert.deepEqual(db.tree.coachEnrollments[BAYAR].p_begin[ME], { option: '2', label: 'Туршилтын хичээл', price: 0, at: NOW });
  // V1 counts the prices it lists, and names the place before it.
  const v1 = database(tree);
  assert.deepEqual(await v1Join(v1.io, { coachId: BAYAR, id: 'p_begin', me: USERS[ME], program: holed, index: 1, note: '', now: NOW }), { toast: 'cpJoinFailed' });
  assert.equal(v1.refused[0].refusal, 'not the price as it is kept');

  // The name goes as it is kept, whatever space stands around it there.
  const spaced = { ...BEGIN, options: [{ label: ' 10 хичээл ', price: 1200000 }] };
  const db2 = database(club({ coachPrograms: { [BAYAR]: { p_begin: spaced } } }));
  assert.deepEqual(await join(db2, { program: spaced, shown: { key: '0', label: '10 хичээл', price: 1200000 } }), { ok: true, key: '0', label: '10 хичээл', price: 1200000 });
  assert.equal(db2.tree.coachEnrollments[BAYAR].p_begin[ME].label, ' 10 хичээл ');

  // A name longer than a request carries is none to ask for: nothing is sent, where V1 sends what is turned down.
  const wordy = { ...BEGIN, options: [BEGIN.options[0], { label: 'Я'.repeat(MOST_LABEL + 1), price: 480000 }] };
  const db3 = database(club({ coachPrograms: { [BAYAR]: { p_begin: wordy } } }));
  assert.deepEqual(await join(db3, { program: wordy, shown: { key: '1', label: 'Я'.repeat(MOST_LABEL), price: 480000 } }), { ok: false, why: 'changed' });
  assert.deepEqual([db3.writes, db3.refused], [[], []]);
  assert.deepEqual(await v1Join(db3.io, { coachId: BAYAR, id: 'p_begin', me: USERS[ME], program: wordy, index: 1, note: '', now: NOW }), { toast: 'cpJoinFailed' });
  assert.equal(db3.refused[0].refusal, 'not a request');
});

test('nothing is asked where there is nothing to ask for', async () => {
  const cases = [
    [{ memberId: '' }, 'not'], [{ memberId: 'a/b' }, 'not'], [{ memberId: '__proto__' }, 'not'],
    [{ memberId: BAYAR }, 'not'],
    [{ coachId: 'x/y' }, 'not'], [{ programId: '' }, 'not'],
    [{ program: null }, 'not'], [{ program: { ...BEGIN, title: '' } }, 'not'], [{ hasMember: false }, 'not'],
    [{ now: NaN }, 'not'], [{ now: Infinity }, 'not'], [{ now: 0 }, 'not'], [{ now: -5 }, 'not'], [{ now: undefined }, 'not'], [{ now: '1778000000000' }, 'not'],
    // The member's own request has not been read yet: it is not known whether one stands.
    [{ request: undefined }, 'not'],
    [{ request: REQUEST }, 'asked'], [{ request: true }, 'asked'], [{ request: {} }, 'asked'], [{ request: 0 }, 'asked'],
    // Asked already, and hidden since: what the member is told is that their request stands.
    [{ request: REQUEST, program: { ...BEGIN, active: false } }, 'asked'], [{ request: REQUEST, coach: COACH_OFF }, 'asked'],
    [{ program: { ...BEGIN, active: false } }, 'closed'], [{ program: { ...BEGIN, active: 'true' } }, 'closed'],
    [{ coach: COACH_OFF }, 'closed'], [{ coach: null }, 'closed'], [{ coach: { ...COACH, active: 1 } }, 'closed'],
    [{ shown: { key: '1', label: '4 хичээл', price: 480001 } }, 'changed'],
    [{ shown: { key: '1', label: '4 хичээл ', price: 480000 } }, 'changed'],
    [{ shown: { key: '0', label: '4 хичээл', price: 480000 } }, 'changed'],
    [{ shown: { key: '7', label: '4 хичээл', price: 480000 } }, 'changed'],
    [{ shown: { key: 1, label: '4 хичээл', price: 480000 } }, 'changed'],
    [{ shown: { key: '1', label: '4 хичээл', price: '480000' } }, 'changed'],
    [{ shown: null }, 'changed'], [{ shown: undefined }, 'changed'], [{ shown: '1' }, 'changed'], [{ shown: ['1', '4 хичээл', 480000] }, 'changed'],
    // The price was taken out, or is another, since the page was drawn.
    [{ program: { ...BEGIN, options: [BEGIN.options[0]] } }, 'changed'],
    [{ program: { ...BEGIN, options: [BEGIN.options[0], { label: '4 хичээл', price: 500000 }] } }, 'changed'],
    [{ program: { ...BEGIN, options: [BEGIN.options[0], { label: '5 хичээл', price: 480000 }] } }, 'changed'],
    // A price that is none to ask for, however it is shown.
    [{ program: { ...BEGIN, options: [BEGIN.options[0], { label: '4 хичээл', price: '480000' }] } }, 'changed'],
    [{ program: { ...BEGIN, options: { 0: BEGIN.options[0], 9: BEGIN.options[1] } }, shown: { key: '9', label: '4 хичээл', price: 480000 } }, 'changed'],
  ];
  for (const [more, why] of cases) {
    const db = database(club());
    assert.deepEqual(await join(db, more), { ok: false, why }, JSON.stringify(more).slice(0, 120));
    await settle();
    assert.deepEqual([db.writes, db.refused, db.notices], [[], [], []]);
    assert.deepEqual(db.tree, club());
  }
});

test('what the database turns down is told as refused, and nobody is told', async () => {
  // A member on hold; a program hidden a moment ago; a coach switched off a moment ago: each as the page still had it.
  for (const [tree, as] of [
    [club(), HELD],
    [club({ coachPrograms: { [BAYAR]: { p_begin: { ...BEGIN, active: false } } } }), ME],
    [club({ coaches: { [BAYAR]: COACH_OFF } }), ME],
    [club({ coachPrograms: { [BAYAR]: { p_begin: { ...BEGIN, options: [BEGIN.options[0], { label: '4 хичээл', price: 500000 }] } } } }), ME],
  ]) {
    const db = database(tree, { as });
    assert.deepEqual(await join(db, { memberId: as }), { ok: false, why: 'refused' });
    await settle();
    assert.deepEqual([db.writes, db.notices], [[], []]);
    assert.equal(db.refused.length, 1);
    assert.deepEqual(db.tree, tree);
  }
  const db = database(club(), { refuse: () => true });
  assert.deepEqual(await join(db), { ok: false, why: 'refused' });
});

test('a note: none where nothing is written, cut between two letters to what the database holds', async () => {
  const sent = async (note) => {
    const db = database(club());
    assert.equal((await join(db, { note })).ok, true);
    return db.tree.coachEnrollments[BAYAR].p_begin[ME];
  };
  for (const note of ['', '   ', '\n', undefined, null, 7, {}, ['x']]) assert.equal(Object.hasOwn(await sent(note), 'note'), false, JSON.stringify(note));
  assert.equal((await sent('  Ням гарагт  ')).note, 'Ням гарагт');
  assert.equal((await sent('я'.repeat(MOST_NOTE + 20))).note, 'я'.repeat(MOST_NOTE));
  // A letter written in two halves is taken whole or not at all.
  const golf = '🏌';
  assert.equal(golf.length, 2);
  assert.equal((await sent(`${'я'.repeat(MOST_NOTE - 1)}${golf}`)).note, 'я'.repeat(MOST_NOTE - 1));
  assert.equal((await sent(`${'я'.repeat(MOST_NOTE - 2)}${golf}`)).note, `${'я'.repeat(MOST_NOTE - 2)}${golf}`);
});

test('a request\'s moment is the clock handed in, to the millisecond', async () => {
  const db = database(club());
  assert.equal((await join(db, { now: NOW + 0.4 })).ok, true);
  assert.equal(db.tree.coachEnrollments[BAYAR].p_begin[ME].at, NOW);
  assert.equal(db.tree.playerPrograms[ME][enrollKey(BAYAR, 'p_begin')].at, NOW);
});

test('a notice after a request: none with no heading, cut to its length, and one that fails undoes nothing', async () => {
  for (const notice of [undefined, null, { title: '', body: 'x' }, { title: '   ', body: 'x' }, { body: 'x' }, { title: 7, body: 'x' }]) {
    const db = database(club());
    assert.equal((await join(db, { notice })).ok, true);
    await settle();
    assert.deepEqual(db.notices, []);
  }
  let db = database(club());
  assert.equal((await join(db, { notice: { title: 'Г'.repeat(300), body: `  ${'б'.repeat(300)}` } })).ok, true);
  await settle();
  assert.deepEqual(db.notices.map(n => [n.notice.title.length, n.notice.body.length, n.notice.link]), [[MOST_NOTICE, MOST_NOTICE, '#/coaching/me']]);
  // The notice is started and not waited for; one that cannot be written, or made, undoes nothing.
  db = database(club());
  db.io.sendNotice = () => Promise.reject(new Error('refused'));
  assert.equal((await join(db)).ok, true);
  db = database(club());
  db.io.sendNotice = () => { throw new Error('no connection'); };
  assert.equal((await join(db)).ok, true);
  db = database(club());
  assert.equal((await join(db, { notice: { get title() { throw new Error('no words'); } } })).ok, true);
  await settle();
  assert.ok(db.tree.coachEnrollments[BAYAR].p_begin[ME]);
  // It is not waited for: the answer is there while the notice is still on its way.
  db = database(club());
  let landed = false;
  db.io.sendNotice = () => new Promise((resolve) => { setTimeout(() => { landed = true; resolve(); }, 20); });
  assert.equal((await join(db)).ok, true);
  assert.equal(landed, false);
});

// ---- Taking a request back ----

test('taking a request back: V1\'s write where the request and the list entry both stand', async () => {
  const db = database(joined());
  assert.deepEqual(await leave(db), { ok: true });
  assert.deepEqual(db.writes, [unenrollWrites(BAYAR, 'p_begin', ME)]);
  assert.deepEqual(db.tree, club({ coachEnrollments: { [BAYAR]: { p_begin: {} } }, playerPrograms: { [ME]: {} } }));
  await settle();
  assert.deepEqual(db.notices, [{ to: BAYAR, notice: { type: 'tn_sched', kind: 'coach', title: LEFT.title, body: LEFT.body, link: '#/coaching/me' } }]);

  // V1, by its own lines, on the same club: the same tree, the same coach told.
  const v1 = database(joined());
  assert.deepEqual(await v1Leave(v1.io, { coachId: BAYAR, id: 'p_begin', me: USERS[ME], program: BEGIN }), { toast: 'cpLeft' });
  assert.deepEqual(v1.tree, db.tree);
  assert.deepEqual(v1.notices.map(n => [n.to, n.what.title, n.what.link]), [[BAYAR, 'cpNtfLeft', '#/coaching/me']]);
});

test('a request left without its list entry is taken back by itself', async () => {
  const tree = joined({ playerPrograms: {} });
  const db = database(tree);
  assert.deepEqual(await leave(db, { entry: null }), { ok: true });
  assert.deepEqual(db.writes, [{ [REQUEST_AT]: null }]);
  assert.equal(db.tree.coachEnrollments[BAYAR].p_begin[ME], undefined);
  // V1 removes both, whatever is there.
  const v1 = database(tree);
  assert.deepEqual(await v1Leave(v1.io, { coachId: BAYAR, id: 'p_begin', me: USERS[ME], program: BEGIN }), { toast: 'coCancelFailed' });
  assert.equal(v1.refused[0].refusal, 'no entry to take off');
  // Whatever is kept at the entry's place is there to be removed with the request.
  for (const entry of [ENTRY(BAYAR, 'p_begin'), true, 0, '', {}]) {
    const all = database(joined(), { refuse: () => false });
    all.io.write = async (writes) => { all.writes.push(writes); };
    assert.deepEqual(await leave(all, { entry }), { ok: true });
    assert.deepEqual(all.writes, [{ [REQUEST_AT]: null, [ENTRY_AT]: null }]);
  }
});

test('nothing is taken back where no request stands, or before both have been read', async () => {
  for (const more of [
    { request: null }, { request: undefined }, { entry: undefined },
    { memberId: '' }, { memberId: 'a/b' }, { coachId: '' }, { coachId: 'constructor' }, { programId: 'p/q' }, { programId: null },
    // The program on the member's list alone is no request to take back.
    { request: null, entry: ENTRY(BAYAR, 'p_begin') },
  ]) {
    const db = database(joined());
    assert.deepEqual(await leave(db, more), { ok: false, why: 'not' }, JSON.stringify(more));
    await settle();
    assert.deepEqual([db.writes, db.refused, db.notices], [[], [], []]);
  }
  // Whatever is kept at the request's place is a request standing.
  for (const request of [true, 0, '', {}, 'x']) {
    const db = database(joined());
    assert.deepEqual(await leave(db, { request }), { ok: true }, JSON.stringify(request));
  }
});

test('a request the database will not let go of is told as refused, and nobody is told', async () => {
  // Taken back from another phone a moment ago: nothing is there any more.
  let db = database(club());
  assert.deepEqual(await leave(db), { ok: false, why: 'refused' });
  // The entry came to be there since it was read.
  db = database(joined());
  assert.deepEqual(await leave(db, { entry: null }), { ok: false, why: 'refused' });
  assert.equal(db.refused[0].refusal, 'still on their list');
  // Somebody else's request.
  db = database(joined(), { as: OTHER });
  assert.deepEqual(await leave(db), { ok: false, why: 'refused' });
  db = database(joined(), { refuse: () => true });
  assert.deepEqual(await leave(db), { ok: false, why: 'refused' });
  await settle();
  assert.deepEqual([db.writes, db.notices], [[], []]);
  assert.deepEqual(db.tree, joined());
});

test('a notice after a request is taken back: none with no heading, and one that fails undoes nothing', async () => {
  let db = database(joined());
  assert.equal((await leave(db, { notice: { title: '', body: 'x' } })).ok, true);
  await settle();
  assert.deepEqual(db.notices, []);
  db = database(joined());
  assert.equal((await leave(db, { notice: undefined })).ok, true);
  db = database(joined());
  db.io.sendNotice = () => Promise.reject(new Error('refused'));
  assert.equal((await leave(db)).ok, true);
  await settle();
  assert.equal(db.tree.coachEnrollments[BAYAR].p_begin[ME], undefined);
});

test('nobody is sent a notice about what they did themselves', async () => {
  // A request under one's own program cannot be made; one found there is taken back, and nobody is told.
  const own = club({
    coachEnrollments: { [BAYAR]: { p_begin: { [BAYAR]: REQUEST } } },
    playerPrograms: { [BAYAR]: { [enrollKey(BAYAR, 'p_begin')]: ENTRY(BAYAR, 'p_begin') } },
  });
  const db = database(own, { as: BAYAR });
  assert.deepEqual(await leave(db, { memberId: BAYAR }), { ok: true });
  await settle();
  assert.deepEqual(db.notices, []);
});

test('what the rules are given is not changed', async () => {
  const program = deepFreeze(JSON.parse(JSON.stringify({ ...BEGIN, options: { 0: BEGIN.options[0], 2: BEGIN.options[2] } })));
  const request = deepFreeze({ ...REQUEST });
  const shown = deepFreeze({ key: '2', label: 'Туршилтын хичээл', price: 0 });
  const notice = deepFreeze({ ...NOTICE });
  programPage({ coach: COACH, hasMember: true, program, request, coachId: BAYAR, programId: 'p_begin', memberId: ME, admin: false });
  const db = database(club({ coachPrograms: { [BAYAR]: { p_begin: program } } }));
  assert.equal((await join(db, { program, shown, notice })).ok, true);
  const back = database(joined());
  assert.equal((await leave(back, { request, entry: deepFreeze(ENTRY(BAYAR, 'p_begin')), notice })).ok, true);
});
