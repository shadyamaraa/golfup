// packages/core/src/program-form.js — a coach's program as its form keeps
// it, apart from any screen: what the form opens on, what is kept of what
// was typed, how a picked picture is made small enough to keep, and the
// save. V1's form (src/coaching-program-page.js: newDraft, shrink,
// saveDraft; src/media.js: readImageFile; src/store.js: saveCoachProgram)
// still carries these rules inline, around the shapes of
// coaching-programs.js; the V2 app runs them from here. So this file keeps
// V1's own lines as they stood on 2026-12-16 — what its form opens on, how
// it tries a picture, what its two buttons write — and holds the shared
// rules to them. The first test reads V1's three files and fails when one
// of those lines is no longer there: whoever changed it carries the change
// into the shared file, and into the lines kept here.
//
// Nothing here touches a database or draws a picture: a tree in memory
// stands in for the first, with what database.rules.json says of the two
// places a save writes, and a canvas that only counts for the second.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyWrites } from '../packages/core/src/coaching.js';
import {
  LEVELS, MAX_OPTIONS, PEOPLE_MAX, POSTER_MAX_CHARS, THUMB_MAX_CHARS, cleanProgram, optionList, programErrors, programId, programList, programWrites,
} from '../packages/core/src/coaching-programs.js';
import { MOST_LABEL, MOST_TITLE } from '../packages/core/src/member-coaching.js';
import { MOST_SUMMARY, programPage } from '../packages/core/src/program-joining.js';
import {
  PICTURE_KINDS, POSTER_TRIES, THUMB_TRIES, formMissing, isPicture, posterPictures, programRecord, saveProgram, shrinkPicture, storedProgram,
  takesBookings,
} from '../packages/core/src/program-form.js';

// ---- V1's own lines, as its files had them on 2026-12-16 ----

/** media.js: a picture the pages draw. */
const v1ValidImageData = (v) => typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(v);

/** newDraft: what the form opens on — `existing` the program as it is kept, for a change; nothing for a new one. */
function v1NewDraft(id, existing) {
  const options = existing ? optionList(existing).map(o => ({ label: o.label, price: o.price || '' })) : [];
  return {
    key: id || 'new', id: id || null, existing: existing || null, step: 1,
    title: existing?.title || '', level: LEVELS.includes(existing?.level) ? existing.level : 'all',
    summary: existing?.summary || '', people: Number(existing?.people) || 1,
    options: options.length ? options : [{ label: '', price: '' }],
    // The poster: undefined — as stored; null — taken away; a data URI — a new one.
    poster: undefined, thumb: null,
    preview: existing && v1ValidImageData(existing.thumb) ? existing.thumb : null,
  };
}

const V1_POSTER_TRIES = [[1400, 0.82], [1200, 0.78], [1000, 0.72], [800, 0.65]];
const V1_THUMB_TRIES = [[360, 0.72], [280, 0.65], [200, 0.6]];

/**
 * readImageFile, from where its canvas is drawn: `canvas(px)` stands for
 * the picture drawn with its longer side `px` at most, and writes itself
 * out as a browser's canvas does.
 */
function v1Read(canvas, { px, maxChars, mime, quality }) {
  let out = canvas(px).toDataURL(mime, quality);
  if (!out.startsWith(`data:${mime}`)) out = canvas(px).toDataURL('image/png');
  if (out.length > maxChars) throw new Error('too-big');
  return out;
}

/** shrink: smaller and plainer until it fits. */
async function v1Shrink(canvas, tries, maxChars) {
  for (const mime of ['image/webp', 'image/jpeg']) {
    for (const [px, quality] of tries) {
      try { return await v1Read(canvas, { px, maxChars, mime, quality }); }
      catch (err) { if (err?.message !== 'too-big') throw err; }
    }
  }
  throw new Error('too-big');
}

/** The «Зураг сонгох» of the form: the poster and its small picture onto the draft, or the toast it shows. */
async function v1Pick(d, canvas) {
  try {
    const poster = await v1Shrink(canvas, V1_POSTER_TRIES, POSTER_MAX_CHARS);
    const thumb = await v1Shrink(canvas, V1_THUMB_TRIES, THUMB_MAX_CHARS);
    Object.assign(d, { poster, thumb, preview: poster });
    return { toast: null };
  } catch (err) {
    return { toast: err?.message === 'too-big' ? 'cwPosterBig' : 'cwPosterBad' };
  }
}

/** «Зургийг хасах». */
function v1Unpick(d) {
  // Taken away: a stored one is cleared at save; a program that never had one just has none.
  Object.assign(d, { poster: d.existing?.hasPoster ? null : undefined, thumb: null, preview: null });
}

/**
 * saveDraft, «Нийтлэх» (`active` true) and «Нууцалж хадгалах»; store.js,
 * saveCoachProgram. `now` and `rand` stand for the phone's clock and its
 * dice.
 */
async function v1Save(io, d, active, me, now, rand = 0.5) {
  const missing = programErrors(d);
  if (missing.length) return { toast: missing[0] === 'title' ? 'cwNeedTitle' : 'cwNeedOption', step: missing[0] === 'title' ? 2 : 3 };
  const id = d.id || programId(now, rand);
  try {
    await io.write(programWrites(me, id, { ...d, active }, { poster: d.poster, thumb: d.thumb, existing: d.existing, now }));
  } catch {
    return { toast: 'coSaveFailed' };
  }
  return { toast: active ? 'cpPublished' : 'cpSavedHidden', id };
}

// ---- What the tests stand on ----

const NOW = new Date(2026, 4, 15, 13, 30).getTime();
const DAY = 24 * 60 * 60 * 1000;
const BAYAR = 'u_1770000000001_bayar1';
const OTHER = 'u_1778000000009_other';
const COACH = { active: true, bio: 'PGA-ийн гишүүн.', place: 'MT Bogd', price30: 50000, price60: 80000 };
const COACH_OFF = { ...COACH, active: false };

/** A picture written out: of a kind, and `chars` letters long in all. */
const picture = (kind, chars) => {
  const head = `data:image/${kind};base64,`;
  return head + 'A'.repeat(Math.max(4, chars - head.length));
};
const WHOLE = picture('webp', 4000);
const SMALL = picture('webp', 400);
const OLD_WHOLE = picture('jpeg', 5000);
const OLD_SMALL = picture('jpeg', 500);

const program = (title, more = {}) => ({ title, level: 'all', summary: '', options: [{ label: '1 сар', price: 300000 }], people: 1, hasPoster: false, active: true, createdAt: 1, updatedAt: 1, ...more });
const PROGRAMS = {
  p_begin: program('Анхан шатны багц сургалт', {
    level: 'beginner', summary: 'Гольфийн анхан шат.\nДөрвөн долоо хоног.', people: 2, thumb: OLD_SMALL, hasPoster: true, createdAt: NOW - 5 * DAY, updatedAt: NOW - DAY,
    options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }, { label: 'Туршилтын хичээл', price: 0 }],
  }),
  p_kids: program('Хүүхдийн зуны сургалт', { createdAt: NOW - 3 * DAY, updatedAt: NOW - 3 * DAY }),
  p_draft: program('Ноорог', { active: false, createdAt: NOW - 2 * DAY }),
};
const ASKED = { p_begin: { [OTHER]: { option: '0', label: '10 хичээл', price: 1200000, at: NOW - DAY } } };

const deepFreeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
};
[COACH, COACH_OFF, PROGRAMS, ASKED].forEach(deepFreeze);

/** What a coach typed, with whatever is put in its place. */
const typed = (more = {}) => ({
  title: 'Зуны эрчимтэй сургалт', level: 'intermediate', summary: 'Өдөр бүр хоёр цаг.',
  options: [{ label: '5 хичээл', price: '600000' }, { label: 'Туршилтын хичээл', price: '' }], people: 2, ...more,
});

// ---- A database in memory ----

const exists = (v) => v !== null && v !== undefined && !(typeof v === 'object' && Object.keys(v).length === 0);
const valueAt = (tree, path) => {
  const v = path.split('/').reduce((node, key) => (node && typeof node === 'object' && Object.hasOwn(node, key) ? node[key] : null), tree);
  return exists(v) ? v : null;
};
const onlyKeys = (record, allowed) => Object.keys(record).every(k => allowed.includes(k));
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Why the database would turn a coach's save away — what
 * database.rules.json says of the two places a save names, told from the
 * tree before it and the tree as it would be after; null where it lets the
 * whole write through. `me` is who writes.
 */
function ruling(before, after, writes, me) {
  const isActive = (coachId) => valueAt(before, `coaches/${coachId}/active`) === true;
  for (const [path, value] of Object.entries(writes)) {
    const keys = path.split('/');
    const [node, a, b] = keys;
    if (node === 'coachPrograms' && keys.length === 3) {
      if (a !== me || !isActive(a)) return 'not this coach\'s program';
      const rec = valueAt(after, path);
      if (!rec) return 'a save removes no program';
      if (!['title', 'active', 'hasPoster', 'createdAt', 'updatedAt'].every(k => exists(rec[k]) || rec[k] === '' || rec[k] === false)) return 'a program with a part missing';
      if (rec.hasPoster !== !!valueAt(after, `coachPosters/${a}/${b}`)) return 'a program and its poster that do not agree';
      if (!(typeof rec.title === 'string' && rec.title.length > 0 && rec.title.length <= 80)) return 'a name that is none';
      if (rec.level !== undefined && !['all', 'beginner', 'intermediate', 'advanced'].includes(rec.level)) return 'a level that is none';
      if (rec.summary !== undefined && !(typeof rec.summary === 'string' && rec.summary.length <= 1000)) return 'words that are none';
      for (const [i, o] of Object.entries(rec.options ?? {})) {
        if (!/^[0-5]$/.test(i) || !o || typeof o !== 'object') return 'a price at no place';
        if (!onlyKeys(o, ['label', 'price'])) return 'a price with a part that is none';
        if (!(typeof o.label === 'string' && o.label.length > 0 && o.label.length <= 40)) return 'a price\'s name that is none';
        if (!(isNumber(o.price) && o.price >= 0 && o.price <= 100000000)) return 'an amount that is none';
      }
      if (rec.people !== undefined && !(isNumber(rec.people) && rec.people >= 1 && rec.people <= 10)) return 'a number of people that is none';
      if (rec.thumb !== undefined && !(typeof rec.thumb === 'string' && rec.thumb.length <= 60000 && rec.thumb.startsWith('data:image/'))) return 'a small picture that is none';
      if (typeof rec.hasPoster !== 'boolean' || typeof rec.active !== 'boolean') return 'a yes or no that is none';
      if (!isNumber(rec.createdAt) || !isNumber(rec.updatedAt)) return 'a moment that is none';
      if (!onlyKeys(rec, ['title', 'level', 'summary', 'options', 'people', 'thumb', 'hasPoster', 'active', 'createdAt', 'updatedAt'])) return 'a program with a part that is none';
    } else if (node === 'coachPosters' && keys.length === 3) {
      if (a !== me || !isActive(a)) return 'not this coach\'s poster';
      const kept = valueAt(after, path);
      if ((valueAt(after, `coachPrograms/${a}/${b}/hasPoster`) === true) !== (kept !== null)) return 'a poster and its program that do not agree';
      if (kept !== null && !(typeof value === 'string' && value.length <= 600000 && value.startsWith('data:image/'))) return 'a poster that is none';
    } else {
      return `no rule lets a save write ${path}`;
    }
  }
  return null;
}

/**
 * A database in memory: the tree, every write it was sent, and the
 * database's own say on each (ruling). `refuse` turns away every write it
 * answers true for, whatever it is; `deaf` takes a write and never says so.
 */
function database(start, { refuse = () => false, deaf = () => false, me = BAYAR } = {}) {
  const db = { tree: JSON.parse(JSON.stringify(start)), writes: [], refused: [], notices: [] };
  db.io = {
    write: async (writes) => {
      const refusal = refuse(writes, db) ? 'switched to refuse' : ruling(db.tree, applyWrites(db.tree, writes), writes, me);
      if (refusal) { db.refused.push({ writes, refusal }); throw Object.assign(new Error('PERMISSION_DENIED'), { code: 'PERMISSION_DENIED' }); }
      db.writes.push(writes);
      db.tree = applyWrites(db.tree, writes);
      if (deaf(writes, db)) throw new Error('the answer never came');
    },
    // Nothing a save does tells anybody: a notice sent would be counted here.
    sendNotice: (memberId, notice) => { db.notices.push({ to: memberId, notice }); },
  };
  return db;
}
/** The club as the database keeps it. */
const club = (more = {}) => ({
  users: Object.fromEntries([BAYAR, OTHER].map(m => [m, { id: m, name: m }])),
  coaches: { [BAYAR]: COACH },
  coachPrograms: { [BAYAR]: PROGRAMS },
  coachPosters: { [BAYAR]: { p_begin: OLD_WHOLE } },
  coachEnrollments: { [BAYAR]: ASKED },
  ...more,
});
/** What a form reads of a database as it stands, for the program under `id`. */
const readOf = (db, id) => ({
  io: db.io, coach: valueAt(db.tree, `coaches/${BAYAR}`), coachId: BAYAR, program: valueAt(db.tree, `coachPrograms/${BAYAR}/${id}`), programId: id, now: NOW,
});
const NEW_ID = programId(NOW, 0.5);

// ---- V1's lines are still V1's ----

test('V1 still has the lines kept here', () => {
  const flat = (s) => s.replace(/\s+/g, ' ');
  const file = (name) => flat(readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'));
  const kept = {
    'coaching-program-page.js': [
      "const options = existing ? optionList(existing).map(o => ({ label: o.label, price: o.price || '' })) : [];",
      "key: id || 'new', id: id || null, existing: existing || null, step: 1,",
      "title: existing?.title || '', level: LEVELS.includes(existing?.level) ? existing.level : 'all',",
      "summary: existing?.summary || '', people: Number(existing?.people) || 1,",
      "options: options.length ? options : [{ label: '', price: '' }],",
      'poster: undefined, thumb: null,',
      'preview: existing && validImageData(existing.thumb) ? existing.thumb : null,',
      "for (const mime of ['image/webp', 'image/jpeg']) {",
      'for (const [px, quality] of tries) {',
      'try { return await readImageFile(file, { px, maxChars, mime, quality }); }',
      "catch (err) { if (err?.message !== 'too-big') throw err; }",
      "throw new Error('too-big');",
      'const POSTER_TRIES = [[1400, 0.82], [1200, 0.78], [1000, 0.72], [800, 0.65]];',
      'const THUMB_TRIES = [[360, 0.72], [280, 0.65], [200, 0.6]];',
      "if (!isCoach(coaches, me.id)) return nothing(ctx, '#/coaching', t('coNotCoachMe'));",
      "if (id && !existing) return nothing(ctx, '#/coaching/me', t('cpNotFound'));",
      'const poster = await shrink(file, POSTER_TRIES, POSTER_MAX_CHARS);',
      'const thumb = await shrink(file, THUMB_TRIES, THUMB_MAX_CHARS);',
      'Object.assign(d, { poster, thumb, preview: poster });',
      "ctx.showToast(t(err?.message === 'too-big' ? 'cwPosterBig' : 'cwPosterBad'), 'error');",
      'Object.assign(d, { poster: d.existing?.hasPoster ? null : undefined, thumb: null, preview: null });',
      "if (d.step === 2 && !d.title.trim()) { ctx.showToast(t('cwNeedTitle'), 'error'); return; }",
      "if (d.step === 3 && programErrors(d).includes('options')) { ctx.showToast(t('cwNeedOption'), 'error'); return; }",
      'const missing = programErrors(d);',
      "ctx.showToast(t(missing[0] === 'title' ? 'cwNeedTitle' : 'cwNeedOption'), 'error');",
      "d.step = missing[0] === 'title' ? 2 : 3;",
      'const id = d.id || programId();',
      'await store.saveCoachProgram(me.id, id, { ...d, active }, { poster: d.poster, thumb: d.thumb, existing: d.existing });',
      "ctx.showToast(t('coSaveFailed'), 'error');",
      "ctx.showToast(t(active ? 'cpPublished' : 'cpSavedHidden'), 'success');",
      "$('#cw-publish').onclick = () => saveDraft(ctx, true);",
      "$('#cw-hide').onclick = () => saveDraft(ctx, false);",
    ],
    'media.js': [
      '&& /^data:image\\/(png|jpeg|webp|gif|svg\\+xml);base64,[A-Za-z0-9+/=]+$/.test(v);',
      'const scale = Math.min(1, px / Math.max(img.width, img.height));',
      "if (mime === 'image/jpeg') {",
      "ctx.fillStyle = '#fff';",
      'let out = canvas.toDataURL(mime, quality);',
      "if (!out.startsWith(`data:${mime}`)) out = canvas.toDataURL('image/png');",
      "if (out.length > maxChars) { reject(new Error('too-big')); return; }",
      "img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad-image')); };",
    ],
    'store.js': [
      'export async function saveCoachProgram(coachId, id, input, opts) { await coachingWrite(programWrites(coachId, id, input, opts)); }',
    ],
  };
  for (const [name, lines] of Object.entries(kept)) {
    const text = file(name);
    for (const line of lines) assert.ok(text.includes(flat(line)), `src/${name} no longer has: ${line}`);
  }
});

test('the tries and the kinds a picture is written in are V1\'s, and the lengths are the database\'s', () => {
  assert.deepEqual(POSTER_TRIES, V1_POSTER_TRIES);
  assert.deepEqual(THUMB_TRIES, V1_THUMB_TRIES);
  assert.deepEqual(PICTURE_KINDS, ['webp', 'jpeg']);
  const rules = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8')).rules;
  assert.ok(rules.coachPosters.$coachId.$programId['.validate'].includes(`<= ${POSTER_MAX_CHARS} `));
  assert.ok(rules.coachPrograms.$coachId.$programId.thumb['.validate'].includes(`<= ${THUMB_MAX_CHARS} `));
  // The lengths this file cuts words to are the ones V1 cuts them to, and the database holds them to.
  assert.equal(cleanProgram({ title: 'а'.repeat(300) }).title.length, MOST_TITLE);
  assert.equal(cleanProgram({ summary: 'а'.repeat(3000) }).summary.length, MOST_SUMMARY);
  assert.equal(cleanProgram({ options: [{ label: 'а'.repeat(300) }] }).options[0].label.length, MOST_LABEL);
  const own = rules.coachPrograms.$coachId.$programId;
  assert.ok(own.title['.validate'].includes(`<= ${MOST_TITLE}`));
  assert.ok(own.summary['.validate'].includes(`<= ${MOST_SUMMARY}`));
  assert.ok(own.options.$i.label['.validate'].includes(`<= ${MOST_LABEL}`));
  assert.ok(own.people['.validate'].includes(`<= ${PEOPLE_MAX}`));
  assert.ok(own.options.$i['.validate'].includes(`^[0-${MAX_OPTIONS - 1}]$`));
});

// ---- What the form reads ----

test('only a coach taking bookings has a form', () => {
  assert.equal(takesBookings(COACH, BAYAR), true);
  assert.equal(takesBookings(COACH_OFF, BAYAR), false);
  assert.equal(takesBookings({ ...COACH, active: 'true' }, BAYAR), false);
  assert.equal(takesBookings(null, BAYAR), false);
  assert.equal(takesBookings('coach', BAYAR), false);
  assert.equal(takesBookings([COACH], BAYAR), false);
  assert.equal(takesBookings(COACH, 'a/b'), false, 'a key that cannot stand in an address');
  assert.equal(takesBookings(COACH, ''), false);
  assert.equal(takesBookings(COACH, 'constructor'), false, 'a name every object answers to');
});

test('the program a form opens on, soundly read', () => {
  assert.deepEqual(storedProgram({ coachId: BAYAR, programId: 'p_begin', program: PROGRAMS.p_begin }), {
    title: 'Анхан шатны багц сургалт', level: 'beginner', summary: 'Гольфийн анхан шат.\nДөрвөн долоо хоног.',
    options: [{ label: '10 хичээл', price: 1200000 }, { label: '4 хичээл', price: 480000 }, { label: 'Туршилтын хичээл', price: 0 }],
    people: 2, hasPoster: true, thumb: OLD_SMALL, active: true, createdAt: NOW - 5 * DAY,
  });
  assert.deepEqual(storedProgram({ coachId: BAYAR, programId: 'p_draft', program: PROGRAMS.p_draft }), {
    title: 'Ноорог', level: 'all', summary: '', options: [{ label: '1 сар', price: 300000 }], people: 1, hasPoster: false, thumb: null, active: false, createdAt: NOW - 2 * DAY,
  });
  // None: nothing kept, nothing with a title, a key that is none.
  for (const none of [null, undefined, 'program', 7, [], {}, { title: '' }, { title: '   ' }, { title: 5 }, { ...PROGRAMS.p_kids, title: null }]) {
    assert.equal(storedProgram({ coachId: BAYAR, programId: 'p_kids', program: none }), null, JSON.stringify(none));
  }
  assert.equal(storedProgram({ coachId: BAYAR, programId: 'a.b', program: PROGRAMS.p_kids }), null);
  assert.equal(storedProgram({ coachId: 'a/b', programId: 'p_kids', program: PROGRAMS.p_kids }), null);
  assert.equal(storedProgram({ coachId: BAYAR, programId: '__proto__', program: PROGRAMS.p_kids }), null);
  // A key that is no word is none, though it would be read as one.
  assert.equal(storedProgram({ coachId: BAYAR, programId: 7, program: PROGRAMS.p_kids }), null);
  assert.equal(storedProgram({ coachId: 7, programId: 'p_kids', program: PROGRAMS.p_kids }), null);
});

test('what a program should not hold is read as far as it can be', () => {
  const odd = storedProgram({
    coachId: BAYAR, programId: 'p_odd',
    program: {
      title: '  Сургалт  ', level: 'expert', summary: 12, people: '3', hasPoster: 'yes', thumb: 'x'.repeat(THUMB_MAX_CHARS + 1), active: 1, createdAt: 'yesterday',
      options: { 0: { label: '  Нэг  ', price: '5000' }, 2: null, 3: { label: '', price: 9 }, 4: { label: 'Хоёр', price: -4 }, x: { label: 'Гурав', price: 1.6 }, 9: 'no' },
    },
  });
  assert.deepEqual(odd, {
    title: 'Сургалт', level: 'all', summary: '', people: 3, hasPoster: false, thumb: null, active: false, createdAt: 0,
    options: [{ label: 'Нэг', price: 5000 }, { label: 'Хоёр', price: 0 }, { label: 'Гурав', price: 2 }],
  });
  // How many learn on one fee: a whole number from two to ten, and one for anything else.
  const peopleOf = (people) => storedProgram({ coachId: BAYAR, programId: 'p', program: { ...PROGRAMS.p_kids, people } }).people;
  assert.deepEqual([1, 2, 10, 11, 0, -3, 2.4, 2.6, '4', 'four', null, [3], true].map(peopleOf), [1, 2, 10, 1, 1, 1, 2, 3, 4, 1, 1, 1, 1]);
  // Six prices at most, the first that have a name.
  const many = storedProgram({ coachId: BAYAR, programId: 'p', program: { ...PROGRAMS.p_kids, options: Array.from({ length: 9 }, (_, i) => ({ label: `${i}`, price: i })) } });
  assert.deepEqual(many.options.map(o => o.label), ['0', '1', '2', '3', '4', '5']);
  // A name and words longer than they are kept are cut, a letter written in two halves never in two.
  const long = storedProgram({ coachId: BAYAR, programId: 'p', program: { ...PROGRAMS.p_kids, title: `${'а'.repeat(79)}😀😀`, summary: 'б'.repeat(1500) } });
  assert.equal(long.title, `${'а'.repeat(79)}😀`);
  assert.equal(long.summary.length, MOST_SUMMARY);
});

test('a form opens on what the program\'s own page shows of it', () => {
  for (const [id, raw] of Object.entries(PROGRAMS)) {
    const form = storedProgram({ coachId: BAYAR, programId: id, program: raw });
    const page = programPage({ coach: COACH, hasMember: true, program: raw, request: null, coachId: BAYAR, programId: id, memberId: BAYAR, admin: false });
    assert.equal(form.title, page.title);
    assert.equal(form.level, page.level);
    assert.equal(form.summary, page.summary);
    assert.equal(form.people, page.people);
    assert.equal(form.hasPoster, page.poster);
    assert.equal(form.thumb, page.thumb);
    assert.deepEqual(form.options, page.options.map(o => ({ label: o.label, price: o.price })));
  }
});

test('for a program made with V1\'s form, the form opens on what V1\'s opens on', () => {
  for (const [id, raw] of Object.entries(PROGRAMS)) {
    const form = storedProgram({ coachId: BAYAR, programId: id, program: raw });
    const v1 = v1NewDraft(id, raw);
    assert.equal(form.title, v1.title);
    assert.equal(form.level, v1.level);
    assert.equal(form.summary, v1.summary);
    assert.equal(form.people, v1.people);
    assert.deepEqual(form.options.map(o => ({ label: o.label, price: o.price || '' })), v1.options);
    assert.equal(form.thumb, v1.preview);
    assert.equal(form.hasPoster, !!v1.existing.hasPoster);
  }
});

// ---- What is kept of what was typed ----

test('what is kept of what was typed is what V1 keeps', () => {
  const samples = [
    typed(),
    typed({ title: '  Нэр  ', summary: '\n  Олон мөр\nхоёр  \n', level: 'advanced', people: 10 }),
    typed({ level: 'expert', people: 0 }),
    typed({ people: 11 }),
    typed({ people: '3' }),
    typed({ options: [{ label: '', price: '5000' }, { label: '  ', price: '' }, { label: ' Нэг ', price: ' 12,000₮ ' }, { label: 'Хоёр', price: 'үнэгүй' }] }),
    typed({ options: Array.from({ length: 9 }, (_, i) => ({ label: `Багц ${i}`, price: String(i * 1000) })) }),
    typed({ options: [{ label: 'Их', price: '999999999' }, { label: 'Яг', price: '100000000' }, { label: 'Тоо', price: 250000 }] }),
    typed({ title: 'а'.repeat(120), summary: 'б'.repeat(1400), options: [{ label: 'в'.repeat(70), price: '1' }] }),
    typed({ options: [] }),
    typed({ title: '' }),
  ];
  for (const input of samples) assert.deepEqual(programRecord(input), cleanProgram(input), JSON.stringify(input).slice(0, 90));
  assert.deepEqual(programRecord(typed()), {
    title: 'Зуны эрчимтэй сургалт', level: 'intermediate', summary: 'Өдөр бүр хоёр цаг.',
    options: [{ label: '5 хичээл', price: 600000 }, { label: 'Туршилтын хичээл', price: 0 }], people: 2,
  });
});

test('words are cut between two letters, never inside one', () => {
  // 79 letters, then one written in two halves: V1 cuts it in two; here it is left out whole.
  const title = `${'а'.repeat(79)}😀`;
  assert.equal(cleanProgram({ title }).title.length, 80);
  assert.equal(programRecord(typed({ title })).title, 'а'.repeat(79));
  assert.equal(programRecord(typed({ title: `${'а'.repeat(78)}😀я` })).title, `${'а'.repeat(78)}😀`);
  assert.equal(programRecord(typed({ summary: `${'б'.repeat(999)}😀` })).summary, 'б'.repeat(999));
  assert.equal(programRecord(typed({ options: [{ label: `${'в'.repeat(39)}⛳️`, price: '1' }] })).options[0].label, `${'в'.repeat(39)}⛳`);
  // Half a letter by itself is no letter.
  assert.equal(programRecord(typed({ title: 'Нэр\uD83D' })).title, 'Нэр');
  // Cut, then with no space at its end.
  assert.equal(programRecord(typed({ title: `${'а'.repeat(79)} я` })).title, 'а'.repeat(79));
});

test('what is no form is a program with nothing in it', () => {
  const nothing = { title: '', level: 'all', summary: '', options: [], people: 1 };
  for (const none of [null, undefined, 'form', 5, [], {}]) assert.deepEqual(programRecord(none), nothing);
  assert.deepEqual(programRecord({ title: 7, summary: ['a'], options: 'none', level: 3, people: 'two' }), nothing);
  assert.deepEqual(programRecord({ title: 'Нэр', options: [null, 'row', 5, ['x'], { label: 9, price: '1' }, { label: 'Багц' }] }).options, [{ label: 'Багц', price: 0 }]);
});

test('what a program lacks is what V1 says it lacks', () => {
  const samples = [typed(), typed({ title: '' }), typed({ title: '   ' }), typed({ options: [] }), typed({ options: [{ label: ' ', price: '5' }] }), typed({ title: '', options: [] })];
  for (const input of samples) assert.equal(formMissing(input), programErrors(input)[0] ?? null);
  assert.equal(formMissing(typed()), null);
  assert.equal(formMissing(typed({ title: ' ' })), 'title');
  assert.equal(formMissing(typed({ options: [{ label: '', price: '9000' }] })), 'options');
  assert.equal(formMissing(typed({ title: '', options: [] })), 'title', 'the name is asked for first, as V1 asks');
  assert.equal(formMissing(null), 'title');
});

// ---- A picture ----

/**
 * A canvas that only counts: a picture whose poster's first try comes out
 * `base` letters long as WebP. Smaller and plainer it is shorter; as JPEG a
 * third longer, as PNG five times as long. `kinds` are the kinds the
 * browser writes; asked for another, it writes a PNG, as a browser does.
 */
function canvasOf(base, kinds = ['webp', 'jpeg', 'png']) {
  const asked = [];
  const canvas = (px) => ({
    toDataURL: (mime, quality = 1) => {
      const kind = mime.replace('image/', '');
      const made = kinds.includes(kind) ? kind : 'png';
      asked.push([px, quality, kind]);
      const weight = made === 'png' ? 5 : (made === 'jpeg' ? 4 / 3 : 1) * (0.35 + quality) / 1.17;
      return picture(made, Math.round(base * (px / 1400) ** 2 * weight));
    },
  });
  canvas.asked = asked;
  return canvas;
}
/** The same canvas as the shared steps are handed one: null for a kind the phone does not write. */
const drawOn = (canvas, kinds = ['webp', 'jpeg']) => async (px, quality, kind) => (kinds.includes(kind) ? canvas(px).toDataURL(`image/${kind}`, quality) : null);
/**
 * What a shrinking answered, with every picture in it told by its head and
 * its length — all a picture of these canvases is — so that a check that
 * fails prints a line and not the picture.
 */
const told = (out) => Object.fromEntries(Object.entries(out).map(([k, v]) => [k, typeof v === 'string' && v.startsWith('data:') ? `${v.slice(0, v.indexOf(',') + 1)} ${v.length} letters` : v]));
/** Whether two pictures are the same, letter for letter, told briefly where they are not. */
const samePicture = (a, b, what) => assert.ok(a === b, `${what}: ${told({ a }).a} is not ${told({ b }).b}`);

test('a picture is made small enough by V1\'s steps: the same picture, after the same tries', async () => {
  for (const [tries, most] of [[POSTER_TRIES, POSTER_MAX_CHARS], [THUMB_TRIES, THUMB_MAX_CHARS]]) {
    // From one that fits at once to one that never does.
    for (let base = most / 4; base < most * 40; base *= 1.17) {
      const mine = canvasOf(base);
      const theirs = canvasOf(base);
      const out = await shrinkPicture(drawOn(mine), tries, most);
      let v1;
      try { v1 = { ok: true, picture: await v1Shrink(theirs, tries, most) }; } catch (err) { v1 = { ok: false, why: err.message === 'too-big' ? 'big' : 'bad' }; }
      assert.deepEqual(told(out), told(v1), `a picture of ${Math.round(base)}`);
      if (out.ok) samePicture(out.picture, v1.picture, `a picture of ${Math.round(base)}`);
      assert.deepEqual(mine.asked, theirs.asked, `the tries of a picture of ${Math.round(base)}`);
      if (out.ok) assert.ok(out.picture.length <= most);
    }
  }
});

test('a picture that fits at once is tried once; one that never fits is tried every way, and told as too large', async () => {
  const small = canvasOf(1000);
  assert.deepEqual(await shrinkPicture(drawOn(small), POSTER_TRIES, POSTER_MAX_CHARS), { ok: true, picture: picture('webp', 1000) });
  assert.deepEqual(small.asked, [[1400, 0.82, 'webp']]);
  const huge = canvasOf(POSTER_MAX_CHARS * 100);
  assert.deepEqual(await shrinkPicture(drawOn(huge), POSTER_TRIES, POSTER_MAX_CHARS), { ok: false, why: 'big' });
  assert.deepEqual(huge.asked, [...POSTER_TRIES.map(([px, q]) => [px, q, 'webp']), ...POSTER_TRIES.map(([px, q]) => [px, q, 'jpeg'])]);
  // One just at the most is kept; one letter longer is not.
  const at = async (chars) => shrinkPicture(async (px, quality, kind) => picture(kind, chars), [[100, 0.5]], 1000);
  assert.deepEqual(told(await at(1000)), told({ ok: true, picture: picture('webp', 1000) }));
  assert.deepEqual(await at(1001), { ok: false, why: 'big' });
});

test('a phone that cannot write WebP goes on to JPEG, where V1\'s browser keeps a PNG that fits', async () => {
  // A picture that fits as a JPEG at the first try and as a PNG at none of them: both come to the same JPEG.
  const base = Math.round(POSTER_MAX_CHARS * 2 / 3);
  const mine = canvasOf(base, ['jpeg', 'png']);
  const theirs = canvasOf(base, ['jpeg', 'png']);
  const calls = [];
  const draw = drawOn(mine, ['jpeg']);
  const out = await shrinkPicture(async (px, quality, kind) => { calls.push([px, quality, kind]); return draw(px, quality, kind); }, POSTER_TRIES, POSTER_MAX_CHARS);
  assert.equal(out.ok, true);
  assert.ok(out.picture.startsWith('data:image/jpeg;base64,'));
  samePicture(out.picture, await v1Shrink(theirs, POSTER_TRIES, POSTER_MAX_CHARS), 'the JPEG');
  // V1 went through every size as a PNG first, each written twice over, and none of them fitted.
  assert.equal(theirs.asked.length, 2 * POSTER_TRIES.length + 1);
  // The kind it cannot write is asked for once, and not again; the picture is drawn once.
  assert.deepEqual(calls, [[1400, 0.82, 'webp'], [1400, 0.82, 'jpeg']]);
  assert.deepEqual(mine.asked, [[1400, 0.82, 'jpeg']]);
  // A picture small enough as a PNG: V1 keeps the PNG, and here it is a JPEG.
  const tiny = await shrinkPicture(drawOn(canvasOf(1000, ['jpeg', 'png']), ['jpeg']), POSTER_TRIES, POSTER_MAX_CHARS);
  assert.ok(tiny.picture.startsWith('data:image/jpeg;base64,'));
  assert.ok((await v1Shrink(canvasOf(1000, ['jpeg', 'png']), POSTER_TRIES, POSTER_MAX_CHARS)).startsWith('data:image/png;base64,'));
  // A phone that writes neither kind has no picture to keep.
  assert.deepEqual(await shrinkPicture(async () => null, POSTER_TRIES, POSTER_MAX_CHARS), { ok: false, why: 'bad' });
  // One that writes JPEG alone, and too large every time: too large.
  assert.deepEqual(await shrinkPicture(drawOn(canvasOf(POSTER_MAX_CHARS * 100), ['jpeg']), POSTER_TRIES, POSTER_MAX_CHARS), { ok: false, why: 'big' });
});

test('what is drawn has to be a picture of the kind asked for', async () => {
  const one = [[100, 0.5]];
  const bad = async (out) => shrinkPicture(async () => out, one, 1000);
  for (const out of [
    '', 'picture', 7, undefined, {}, 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 'data:image/gif;base64,AAAA', 'data:image/png;base64,AAAA',
    'data:image/jpeg;base64,AAAA', 'data:image/webp;base64,', 'data:image/webp;base64,AA AA', 'data:image/webp;base64,AAAA\n', 'data:image/webp;utf8,AAAA',
    ' data:image/webp;base64,AAAA', 'data:image/webp;base64,AAAA" onerror="x',
  ]) assert.deepEqual(await bad(out), { ok: false, why: 'bad' }, String(out));
  assert.deepEqual(await bad('data:image/webp;base64,AAAA'), { ok: true, picture: 'data:image/webp;base64,AAAA' });
  assert.deepEqual(await bad('data:image/webp;base64,AA+/AA=='), { ok: true, picture: 'data:image/webp;base64,AA+/AA==' });
  // A picture that cannot be read: what the drawing throws is thrown on.
  await assert.rejects(shrinkPicture(async () => { throw new Error('unreadable'); }, one, 1000), /unreadable/);
});

test('a picture as a program keeps it: the poster and its small picture, both or neither', async () => {
  const canvas = canvasOf(POSTER_MAX_CHARS * 2);
  const theirs = canvasOf(POSTER_MAX_CHARS * 2);
  const out = await posterPictures(drawOn(canvas));
  const d = v1NewDraft(null, null);
  assert.deepEqual(await v1Pick(d, theirs), { toast: null });
  assert.deepEqual(told(out), told({ ok: true, whole: d.poster, small: d.thumb }));
  samePicture(out.whole, d.poster, 'the poster');
  samePicture(out.small, d.thumb, 'the small picture');
  assert.ok(isPicture(out.whole, POSTER_MAX_CHARS) && isPicture(out.small, THUMB_MAX_CHARS));
  assert.deepEqual(canvas.asked, theirs.asked, 'the poster first, then the small picture, each by its own tries');
  // Too large for a poster: nothing, and the small picture is not tried.
  const huge = canvasOf(POSTER_MAX_CHARS * 100);
  assert.deepEqual(await posterPictures(drawOn(huge)), { ok: false, why: 'big' });
  assert.equal(huge.asked.length, 2 * POSTER_TRIES.length);
  assert.deepEqual(await v1Pick(v1NewDraft(null, null), canvasOf(POSTER_MAX_CHARS * 100)), { toast: 'cwPosterBig' });
  // A poster that fits whose small picture never does: nothing.
  let calls = 0;
  const lopsided = async (px, quality, kind) => { calls += 1; return picture(kind, px > 400 ? 1000 : THUMB_MAX_CHARS + 1); };
  assert.deepEqual(await posterPictures(lopsided), { ok: false, why: 'big' });
  assert.equal(calls, 1 + 2 * THUMB_TRIES.length);
  // One that cannot be read.
  await assert.rejects(posterPictures(async () => { throw new Error('unreadable'); }), /unreadable/);
});

test('a picture that can be kept: of the two kinds, written out whole, and no longer than it may be', () => {
  assert.equal(isPicture(WHOLE, POSTER_MAX_CHARS), true);
  assert.equal(isPicture(picture('jpeg', POSTER_MAX_CHARS), POSTER_MAX_CHARS), true);
  assert.equal(isPicture(picture('jpeg', POSTER_MAX_CHARS + 1), POSTER_MAX_CHARS), false);
  assert.equal(isPicture(picture('webp', THUMB_MAX_CHARS + 1), THUMB_MAX_CHARS), false);
  for (const none of [null, undefined, 5, {}, '', 'data:image/png;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 'data:image/webp;base64,', 'https://example.com/a.webp']) {
    assert.equal(isPicture(none, POSTER_MAX_CHARS), false, String(none));
  }
});

// ---- The save ----

test('a new program saved: V1\'s one write, the program whole, and nobody is told', async () => {
  const db = database(club());
  const out = await saveProgram({ ...readOf(db, NEW_ID), fresh: true, input: typed(), show: true });
  assert.deepEqual(out, { ok: true, active: true, title: 'Зуны эрчимтэй сургалт' });
  const d = Object.assign(v1NewDraft(null, null), typed());
  const v1 = database(club());
  assert.deepEqual(await v1Save(v1.io, d, true, BAYAR, NOW), { toast: 'cpPublished', id: NEW_ID });
  assert.deepEqual(db.writes, v1.writes);
  assert.deepEqual(db.writes, [{
    [`coachPrograms/${BAYAR}/${NEW_ID}`]: {
      title: 'Зуны эрчимтэй сургалт', level: 'intermediate', summary: 'Өдөр бүр хоёр цаг.',
      options: [{ label: '5 хичээл', price: 600000 }, { label: 'Туршилтын хичээл', price: 0 }], people: 2,
      active: true, hasPoster: false, createdAt: NOW, updatedAt: NOW,
    },
  }]);
  assert.deepEqual(db.notices, []);
  // It is there for the members, and for the coach's desk.
  assert.equal(programList(valueAt(db.tree, `coachPrograms/${BAYAR}`)).some(p => p.id === NEW_ID), true);
  // The name is told as it was saved: without the spaces typed around it, and no longer than a name is kept.
  const long = database(club());
  const kept = 'Ө'.repeat(MOST_TITLE);
  assert.deepEqual(
    await saveProgram({ ...readOf(long, NEW_ID), fresh: true, input: typed({ title: `  ${kept}өө  ` }), show: false }),
    { ok: true, active: false, title: kept },
  );
  assert.equal(valueAt(long.tree, `coachPrograms/${BAYAR}/${NEW_ID}/title`), kept);
});

test('a new program with a poster: the program and the poster in one write, as V1 writes them', async () => {
  const db = database(club());
  const out = await saveProgram({ ...readOf(db, NEW_ID), fresh: true, input: typed(), poster: { whole: WHOLE, small: SMALL }, show: true });
  assert.equal(out.ok, true);
  const d = Object.assign(v1NewDraft(null, null), typed(), { poster: WHOLE, thumb: SMALL });
  const v1 = database(club());
  await v1Save(v1.io, d, true, BAYAR, NOW);
  assert.deepEqual(db.writes, v1.writes);
  assert.equal(db.writes.length, 1);
  assert.equal(db.writes[0][`coachPosters/${BAYAR}/${NEW_ID}`], WHOLE);
  assert.equal(db.writes[0][`coachPrograms/${BAYAR}/${NEW_ID}`].thumb, SMALL);
  assert.equal(db.writes[0][`coachPrograms/${BAYAR}/${NEW_ID}`].hasPoster, true);
});

test('saved hidden: the same program, which the members are not shown', async () => {
  const db = database(club());
  const out = await saveProgram({ ...readOf(db, NEW_ID), fresh: true, input: typed(), show: false });
  assert.deepEqual(out, { ok: true, active: false, title: 'Зуны эрчимтэй сургалт' });
  const v1 = database(club());
  assert.deepEqual(await v1Save(v1.io, Object.assign(v1NewDraft(null, null), typed()), false, BAYAR, NOW), { toast: 'cpSavedHidden', id: NEW_ID });
  assert.deepEqual(db.writes, v1.writes);
  assert.equal(valueAt(db.tree, `coachPrograms/${BAYAR}/${NEW_ID}/active`), false);
  assert.equal(programList(valueAt(db.tree, `coachPrograms/${BAYAR}`)).some(p => p.id === NEW_ID), false);
  // Anything but a plain yes is hidden.
  for (const show of [undefined, null, 1, 'true']) {
    const other = database(club());
    assert.equal((await saveProgram({ ...readOf(other, NEW_ID), fresh: true, input: typed(), show })).active, false);
  }
});

test('a program changed: V1\'s write over the same place, with its poster, its small picture and the moment it was made left as they are', async () => {
  const db = database(club());
  const out = await saveProgram({ ...readOf(db, 'p_begin'), fresh: false, input: typed(), show: true });
  assert.deepEqual(out, { ok: true, active: true, title: 'Зуны эрчимтэй сургалт' });
  const d = Object.assign(v1NewDraft('p_begin', PROGRAMS.p_begin), typed());
  const v1 = database(club());
  await v1Save(v1.io, d, true, BAYAR, NOW);
  assert.deepEqual(db.writes, v1.writes);
  assert.deepEqual(db.writes, [{
    [`coachPrograms/${BAYAR}/p_begin`]: {
      title: 'Зуны эрчимтэй сургалт', level: 'intermediate', summary: 'Өдөр бүр хоёр цаг.',
      options: [{ label: '5 хичээл', price: 600000 }, { label: 'Туршилтын хичээл', price: 0 }], people: 2,
      active: true, hasPoster: true, createdAt: NOW - 5 * DAY, updatedAt: NOW, thumb: OLD_SMALL,
    },
  }]);
  assert.equal(valueAt(db.tree, `coachPosters/${BAYAR}/p_begin`), OLD_WHOLE, 'the poster is not written again');
  // Who asked to join it is left as it was.
  assert.deepEqual(valueAt(db.tree, `coachEnrollments/${BAYAR}/p_begin`), ASKED.p_begin);
});

test('a program opened and saved with nothing typed over is saved as it was, but for its moment', async () => {
  for (const id of Object.keys(PROGRAMS)) {
    const db = database(club());
    const form = storedProgram({ coachId: BAYAR, programId: id, program: PROGRAMS[id] });
    const out = await saveProgram({ ...readOf(db, id), fresh: false, input: form, show: form.active });
    assert.equal(out.ok, true, id);
    assert.deepEqual(valueAt(db.tree, `coachPrograms/${BAYAR}/${id}`), { ...PROGRAMS[id], updatedAt: NOW });
  }
});

test('a poster taken away: V1\'s write — the program says it has none, keeps no small picture, and the poster goes', async () => {
  const db = database(club());
  const out = await saveProgram({ ...readOf(db, 'p_begin'), fresh: false, input: typed(), poster: null, show: true });
  assert.equal(out.ok, true);
  const d = Object.assign(v1NewDraft('p_begin', PROGRAMS.p_begin), typed());
  v1Unpick(d);
  const v1 = database(club());
  await v1Save(v1.io, d, true, BAYAR, NOW);
  assert.deepEqual(db.writes, v1.writes);
  const saved = valueAt(db.tree, `coachPrograms/${BAYAR}/p_begin`);
  assert.equal(saved.hasPoster, false);
  assert.equal('thumb' in saved, false);
  assert.equal(valueAt(db.tree, `coachPosters/${BAYAR}/p_begin`), null);
});

test('a new poster over an old one: V1\'s write — the poster and its small picture are the new ones', async () => {
  const db = database(club());
  const out = await saveProgram({ ...readOf(db, 'p_begin'), fresh: false, input: typed(), poster: { whole: WHOLE, small: SMALL }, show: true });
  assert.equal(out.ok, true);
  const d = Object.assign(v1NewDraft('p_begin', PROGRAMS.p_begin), typed(), { poster: WHOLE, thumb: SMALL });
  const v1 = database(club());
  await v1Save(v1.io, d, true, BAYAR, NOW);
  assert.deepEqual(db.writes, v1.writes);
  assert.equal(valueAt(db.tree, `coachPosters/${BAYAR}/p_begin`), WHOLE);
  assert.equal(valueAt(db.tree, `coachPrograms/${BAYAR}/p_begin/thumb`), SMALL);
  assert.equal(valueAt(db.tree, `coachPrograms/${BAYAR}/p_begin/createdAt`), NOW - 5 * DAY);
});

test('no poster wanted for a program that has none: the poster\'s place is written empty all the same, where V1 leaves it alone', async () => {
  const db = database(club());
  const out = await saveProgram({ ...readOf(db, 'p_kids'), fresh: false, input: typed(), poster: null, show: true });
  assert.equal(out.ok, true);
  const d = Object.assign(v1NewDraft('p_kids', PROGRAMS.p_kids), typed());
  v1Unpick(d);
  assert.equal(d.poster, undefined);
  const v1 = database(club());
  await v1Save(v1.io, d, true, BAYAR, NOW);
  assert.deepEqual(db.writes, [{ ...v1.writes[0], [`coachPosters/${BAYAR}/p_kids`]: null }]);
  assert.deepEqual(db.tree, v1.tree, 'the database stands the same after either');
});

test('a save is checked against the coach as they are read at the press', async () => {
  // Switched off since the form opened: nothing is sent. V1 sends its write, which the database turns away.
  const db = database(club({ coaches: { [BAYAR]: COACH_OFF } }));
  assert.deepEqual(await saveProgram({ ...readOf(db, NEW_ID), fresh: true, input: typed(), show: true }), { ok: false, why: 'not' });
  assert.deepEqual([db.writes, db.refused], [[], []]);
  assert.deepEqual(await v1Save(db.io, Object.assign(v1NewDraft(null, null), typed()), true, BAYAR, NOW), { toast: 'coSaveFailed' });
  assert.equal(db.refused.length, 1);
  for (const coach of [null, undefined, 'coach', { ...COACH, active: 1 }]) {
    const other = database(club());
    assert.deepEqual(await saveProgram({ ...readOf(other, 'p_kids'), coach, fresh: false, input: typed(), show: true }), { ok: false, why: 'not' });
    assert.deepEqual(other.writes, []);
  }
  const other = database(club());
  assert.deepEqual(await saveProgram({ ...readOf(other, 'p_kids'), coachId: 'a/b', fresh: false, input: typed(), show: true }), { ok: false, why: 'not' });
  for (const now of [NaN, Infinity, undefined, '5', 0, -NOW]) {
    assert.deepEqual(await saveProgram({ ...readOf(other, 'p_kids'), fresh: false, input: typed(), show: true, now }), { ok: false, why: 'not' });
  }
  assert.deepEqual(other.writes, []);
});

test('a change to a program that is no longer there is not made, where V1 writes the program anew', async () => {
  // Removed from another phone while the form was open.
  const start = club({ coachPrograms: { [BAYAR]: { p_begin: PROGRAMS.p_begin } }, coachPosters: {}, coachEnrollments: {} });
  const db = database(start);
  assert.deepEqual(await saveProgram({ ...readOf(db, 'p_kids'), fresh: false, input: typed(), show: true }), { ok: false, why: 'gone' });
  assert.deepEqual([db.writes, db.refused], [[], []]);
  const v1 = database(start);
  assert.deepEqual(await v1Save(v1.io, Object.assign(v1NewDraft('p_kids', PROGRAMS.p_kids), typed()), true, BAYAR, NOW), { toast: 'cpPublished', id: 'p_kids' });
  assert.equal(valueAt(v1.tree, `coachPrograms/${BAYAR}/p_kids/title`), 'Зуны эрчимтэй сургалт');
  // A key no program is kept under, for a change and for a new one.
  for (const id of ['a/b', '', '__proto__', 'p.x']) {
    for (const fresh of [true, false]) {
      assert.deepEqual(await saveProgram({ ...readOf(db, 'p_kids'), programId: id, program: PROGRAMS.p_kids, fresh, input: typed(), show: true }), { ok: false, why: 'gone' });
    }
  }
  // What is kept at the place is no program.
  for (const program of [null, 'x', {}, { title: '' }]) {
    assert.deepEqual(await saveProgram({ ...readOf(db, 'p_begin'), program, fresh: false, input: typed(), show: true }), { ok: false, why: 'gone' });
  }
  assert.deepEqual(db.writes, []);
});

test('what a save keeps of the program is taken as the program stands at the press', async () => {
  // The form opened on a program with no poster; one was put on it from another phone since.
  const db = database(club());
  const whenOpened = PROGRAMS.p_kids;
  await db.io.write(programWrites(BAYAR, 'p_kids', whenOpened, { poster: OLD_WHOLE, thumb: OLD_SMALL, existing: whenOpened, now: NOW - 60000 }));
  db.writes.length = 0;
  // V1 writes that the program has no poster, as its form opened: the database turns that away.
  const v1 = database(db.tree);
  assert.deepEqual(await v1Save(v1.io, Object.assign(v1NewDraft('p_kids', whenOpened), typed()), true, BAYAR, NOW), { toast: 'coSaveFailed' });
  assert.equal(v1.refused[0].refusal, 'a program and its poster that do not agree');
  // Here the poster is left as it is now.
  assert.equal((await saveProgram({ ...readOf(db, 'p_kids'), fresh: false, input: typed(), show: true })).ok, true);
  const saved = valueAt(db.tree, `coachPrograms/${BAYAR}/p_kids`);
  assert.deepEqual([saved.hasPoster, saved.thumb, saved.createdAt], [true, OLD_SMALL, NOW - 3 * DAY]);
  assert.equal(valueAt(db.tree, `coachPosters/${BAYAR}/p_kids`), OLD_WHOLE);
});

test('a small picture the database would not take again is left out, so that the rest is saved', async () => {
  for (const thumb of ['x'.repeat(100), 5, 'x'.repeat(THUMB_MAX_CHARS + 1), `data:image/png;base64,${'A'.repeat(THUMB_MAX_CHARS)}`]) {
    const db = database(club({ coachPrograms: { [BAYAR]: { p_begin: { ...PROGRAMS.p_begin, thumb } } } }));
    const out = await saveProgram({ ...readOf(db, 'p_begin'), fresh: false, input: typed(), show: true });
    assert.equal(out.ok, true, String(thumb).slice(0, 30));
    const saved = valueAt(db.tree, `coachPrograms/${BAYAR}/p_begin`);
    assert.equal('thumb' in saved, false);
    assert.equal(saved.hasPoster, true);
  }
  // One of a kind V1's pages draw and this file does not make stays as it is.
  const gif = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
  const db = database(club({ coachPrograms: { [BAYAR]: { p_begin: { ...PROGRAMS.p_begin, thumb: gif } } } }));
  await saveProgram({ ...readOf(db, 'p_begin'), fresh: false, input: typed(), show: true });
  assert.equal(valueAt(db.tree, `coachPrograms/${BAYAR}/p_begin/thumb`), gif);
});

test('a second press after one whose answer never came writes the same program, where V1 makes another', async () => {
  // The first write is taken, and the phone never hears of it.
  let first = true;
  const deaf = () => { const was = first; first = false; return was; };
  const db = database(club(), { deaf });
  const press = (more = {}) => saveProgram({ ...readOf(db, NEW_ID), fresh: true, input: typed(), poster: { whole: WHOLE, small: SMALL }, show: true, ...more });
  assert.deepEqual(await press(), { ok: false, why: 'refused' });
  assert.equal(valueAt(db.tree, `coachPrograms/${BAYAR}/${NEW_ID}/title`), 'Зуны эрчимтэй сургалт');
  // Pressed again a minute later, with the poster taken away meanwhile: the one program, made when it was first made.
  assert.equal((await press({ poster: null, now: NOW + 60000 })).ok, true);
  const mine = valueAt(db.tree, `coachPrograms/${BAYAR}`);
  assert.deepEqual(Object.keys(mine).sort(), [...Object.keys(PROGRAMS), NEW_ID].sort());
  assert.deepEqual([mine[NEW_ID].createdAt, mine[NEW_ID].updatedAt, mine[NEW_ID].hasPoster], [NOW, NOW + 60000, false]);
  assert.equal(valueAt(db.tree, `coachPosters/${BAYAR}/${NEW_ID}`), null);
  // V1 gives the program a key at each press.
  let v1First = true;
  const v1 = database(club(), { deaf: () => { const was = v1First; v1First = false; return was; } });
  const d = Object.assign(v1NewDraft(null, null), typed());
  assert.deepEqual(await v1Save(v1.io, d, true, BAYAR, NOW, 0.1), { toast: 'coSaveFailed' });
  assert.equal((await v1Save(v1.io, d, true, BAYAR, NOW + 60000, 0.9)).toast, 'cpPublished');
  assert.equal(Object.keys(valueAt(v1.tree, `coachPrograms/${BAYAR}`)).length, Object.keys(PROGRAMS).length + 2);
});

test('nothing is saved that lacks a name or a price, and why is told as V1 tells it', async () => {
  const db = database(club());
  for (const [input, why, toast] of [
    [typed({ title: '  ' }), 'title', 'cwNeedTitle'], [typed({ options: [{ label: '', price: '5000' }] }), 'options', 'cwNeedOption'],
    [typed({ title: '', options: [] }), 'title', 'cwNeedTitle'], [null, 'title', null],
  ]) {
    assert.deepEqual(await saveProgram({ ...readOf(db, NEW_ID), fresh: true, input, show: true }), { ok: false, why });
    if (toast) assert.equal((await v1Save(db.io, Object.assign(v1NewDraft(null, null), input), true, BAYAR, NOW)).toast, toast);
  }
  assert.deepEqual([db.writes, db.refused], [[], []]);
});

test('a poster that is none is not handed to the database', async () => {
  const db = database(club());
  const bad = [
    WHOLE, {}, [], 5, { whole: WHOLE }, { small: SMALL }, { whole: WHOLE, small: null }, { whole: null, small: SMALL },
    { whole: picture('webp', POSTER_MAX_CHARS + 1), small: SMALL }, { whole: WHOLE, small: picture('webp', THUMB_MAX_CHARS + 1) },
    { whole: 'data:image/svg+xml;base64,AAAA', small: SMALL }, { whole: WHOLE, small: 'data:text/html;base64,AAAA' },
    { whole: 'https://example.com/poster.webp', small: SMALL }, { whole: picture('png', 4000), small: SMALL },
  ];
  for (const poster of bad) {
    assert.deepEqual(await saveProgram({ ...readOf(db, 'p_begin'), fresh: false, input: typed(), poster, show: true }), { ok: false, why: 'picture' }, JSON.stringify(poster).slice(0, 60));
  }
  assert.deepEqual([db.writes, db.refused], [[], []]);
  // The longest of each that may be kept is kept.
  const most = { whole: picture('jpeg', POSTER_MAX_CHARS), small: picture('jpeg', THUMB_MAX_CHARS) };
  assert.equal((await saveProgram({ ...readOf(db, 'p_begin'), fresh: false, input: typed(), poster: most, show: true })).ok, true);
  assert.equal(valueAt(db.tree, `coachPosters/${BAYAR}/p_begin`).length, POSTER_MAX_CHARS);
});

test('what the database turns away is told as refused, and nothing is half saved', async () => {
  const db = database(club(), { refuse: () => true });
  const out = await saveProgram({ ...readOf(db, 'p_begin'), fresh: false, input: typed(), poster: { whole: WHOLE, small: SMALL }, show: true });
  assert.deepEqual(out, { ok: false, why: 'refused' });
  assert.deepEqual(db.tree, club());
  assert.deepEqual(db.writes, []);
});

test('everything a save writes, the database takes: the longest words, the most prices, the largest amounts', async () => {
  const db = database(club());
  const input = typed({
    title: `${'а'.repeat(79)}😀`, summary: `${'б'.repeat(999)}😀`, people: 99,
    options: [...Array.from({ length: 8 }, (_, i) => ({ label: `${'в'.repeat(38)}${i}😀`, price: '999999999999' })), { label: 'ес', price: '1' }],
  });
  const out = await saveProgram({ ...readOf(db, NEW_ID), fresh: true, input, poster: { whole: picture('webp', POSTER_MAX_CHARS), small: picture('webp', THUMB_MAX_CHARS) }, show: true });
  assert.equal(out.ok, true);
  assert.deepEqual(db.refused, []);
  const saved = valueAt(db.tree, `coachPrograms/${BAYAR}/${NEW_ID}`);
  assert.equal(saved.title, 'а'.repeat(79));
  assert.equal(saved.summary, 'б'.repeat(999));
  assert.equal(saved.people, PEOPLE_MAX);
  assert.equal(saved.options.length, MAX_OPTIONS);
  assert.deepEqual(saved.options[0], { label: `${'в'.repeat(38)}0`, price: 100000000 });
  // V1 cuts the name inside its last letter.
  assert.equal(cleanProgram(input).title.length, 80);
  assert.notEqual(cleanProgram(input).title, saved.title);
});

test('a program is stamped by the clock handed in, at a whole moment', async () => {
  const db = database(club());
  await saveProgram({ ...readOf(db, NEW_ID), fresh: true, input: typed(), show: true, now: NOW + 0.6 });
  assert.deepEqual([valueAt(db.tree, `coachPrograms/${BAYAR}/${NEW_ID}/createdAt`), valueAt(db.tree, `coachPrograms/${BAYAR}/${NEW_ID}/updatedAt`)], [NOW + 1, NOW + 1]);
  // A program that names no moment it was made at is made now.
  const odd = database(club({ coachPrograms: { [BAYAR]: { p_kids: { ...PROGRAMS.p_kids, createdAt: 'long ago' } } } }));
  await saveProgram({ ...readOf(odd, 'p_kids'), fresh: false, input: typed(), show: true });
  assert.equal(valueAt(odd.tree, `coachPrograms/${BAYAR}/p_kids/createdAt`), NOW);
});

test('what a save is given is not changed', async () => {
  const db = database(club());
  const input = deepFreeze(typed());
  const poster = deepFreeze({ whole: WHOLE, small: SMALL });
  const read = deepFreeze({ coach: { ...COACH }, program: JSON.parse(JSON.stringify(PROGRAMS.p_begin)) });
  const out = await saveProgram({ io: db.io, ...read, coachId: BAYAR, programId: 'p_begin', fresh: false, input, poster, show: true, now: NOW });
  assert.equal(out.ok, true);
  assert.deepEqual(input, typed());
  storedProgram({ coachId: BAYAR, programId: 'p_begin', program: read.program });
  programRecord(input);
});
