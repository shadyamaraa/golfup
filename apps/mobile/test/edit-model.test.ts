import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editVerdict } from '@ubgolf/core/game-edit';
import { clockChoices, pickFormat, pickStrokeMode, pickTee, typeCourse, clearTee } from '../src/create/wizard-model.ts';
import type { Game } from '../src/data/games.ts';
import {
  bookingNote, changeNotes, changeRows, coursesFor, deleteAskText, deleteHint, deleteRefusalText, draftOf, editRefusalText, ownCode,
  patchOf, pickCourse, pickSize, rebase, resizeNotes, review, roundLabel, sizesFor, visibilityChoices, whenProblem, type Allowed,
  type EditDraft,
} from '../src/edit/edit-model.ts';
import { setLang, t } from '../src/i18n/index.ts';

const NOW = new Date('2026-12-07T10:00:00').getTime();
const SKY = 'Sky Resort Golf Club';
const CHINGGIS = 'Chinggis Khaan Golf Course';
const HORIZON = 'Horizon Hills Golf & Country Club';
const FOREST = ['Forest City Classic Golf Course', 'Forest City Legacy Golf Course'];
const org = { id: 'u_org', role: 'user' };
const admin = { id: 'u_adm', role: 'admin' };
const entry = (id: string) => ({ id, name: id, joinedAt: 1 });

/** A game as the wizard saves one. */
const game = (more: Partial<Game> = {}): Game => ({
  id: 'g1', createdBy: 'u_org', creatorName: 'Enkhbat', date: '2026-12-08', time: '10:10', location: SKY,
  description: 'Шотган', groupSize: 4, holes: 'full18', format: 'stroke', scoreMode: 'comp', status: 'open', isPrivate: false,
  course: { name: SKY, rating: 69.4, slope: 127, par: 72, tee: 'white' },
  groups: [[entry('u_org'), entry('u_b'), entry('u_c')]], waitingList: [],
  ...more,
});
const booked = (more: Partial<Game> = {}) => game({ bookingId: 6201, bookingCode: 'R4B7Q', ...more });
/** A record from before most of those fields existed. */
const old = (more: Partial<Game> = {}): Game => ({
  id: 'g1', createdBy: 'u_org', date: '2026-12-08', time: '9:00', location: 'Хүй долоон худаг', status: 'open',
  groups: [[entry('u_org')]],
  ...more,
});
const allowed = (g: Game, d: EditDraft, viewer = org): Allowed => {
  const verdict = editVerdict(g, viewer, patchOf(g, d), NOW);
  assert.equal(verdict.ok, true);
  return verdict as Allowed;
};
const ctx = { t, lang: 'mn' as const };

// ---- The draft ----

test('the wizard opens on the game as it is', () => {
  assert.deepEqual(draftOf(game()), {
    location: SKY, date: '2026-12-08', time: '10:10', groupSize: 4, format: 'stroke', strokeMode: 'comp', visibility: 'public',
    tee: 'white', rating: '69.4', slope: '127', par: '72', description: 'Шотган',
  });
  // An older record: what it does not say reads as the game's page reads it.
  assert.deepEqual(draftOf(old()), {
    location: 'Хүй долоон худаг', date: '2026-12-08', time: '9:00', groupSize: 4, format: 'stroke', strokeMode: 'normal', visibility: 'public',
    tee: null, rating: '', slope: '', par: '', description: '',
  });
  assert.equal(draftOf(game({ audience: 'followers' })).visibility, 'followers');
  // The invited only is the wizard's third (the owner's word of 2026-12-20); what V1 made for its circles is none of them.
  assert.equal(draftOf(game({ isPrivate: true })).visibility, 'private');
  assert.equal(draftOf(game({ targetCommunities: ['eagle'] })).visibility, 'keep');
  assert.equal(draftOf(game({ targetCommunity: 'eagle' })).visibility, 'keep');
  // A rating is written to one decimal place; numbers typed by hand have no tee.
  const typed = draftOf(game({ course: { name: SKY, rating: 67, slope: 121, par: 72 } }));
  assert.deepEqual([typed.tee, typed.rating, typed.slope, typed.par], [null, '67.0', '121', '72']);
  assert.equal(draftOf(game({ format: 'match', scoreMode: 'normal' })).strokeMode, 'normal');
});

test('opened and saved untouched, nothing is asked to change — whatever the record is like', () => {
  const games = [
    game(), booked(), old(), old({ description: ' зай ' }), game({ isPrivate: true }), game({ targetCommunities: ['eagle'] }),
    game({ audience: 'followers' }), game({ format: 'foursome', scoreMode: 'normal' }), game({ course: undefined }),
    game({ course: { name: CHINGGIS, rating: 67, slope: 121, par: 72 } }), game({ groupSize: 6 }), game({ time: '10:08' }),
    game({ course: { name: SKY, rating: 69.45, slope: 127, par: 72, tee: 'white' } }),
  ];
  for (const g of games) {
    assert.deepEqual(patchOf(g, draftOf(g)), {}, JSON.stringify(g.course));
    assert.equal(allowed(g, draftOf(g)).nothing, true);
  }
});

test('only what the organiser changed is sent', () => {
  const g = game();
  const d = draftOf(g);
  assert.deepEqual(patchOf(g, { ...d, date: '2026-12-09' }), { date: '2026-12-09' });
  assert.deepEqual(patchOf(g, { ...d, time: '14:30' }), { time: '14:30' });
  assert.deepEqual(patchOf(g, { ...d, groupSize: 3 }), { groupSize: 3 });
  assert.deepEqual(patchOf(g, { ...d, description: 'Шинэ ' }), { description: 'Шинэ ' });
  assert.deepEqual(patchOf(g, { ...d, description: ' Шотган  ' }), {}, 'a space is not a change');
  assert.deepEqual(patchOf(g, { ...d, description: '' }), { description: '' });
  assert.deepEqual(patchOf(g, { ...d, visibility: 'followers' }), { visibility: 'followers' });
  // The audience V1 gave a game stays unless one of the two is chosen.
  const circles = game({ targetCommunities: ['eagle'] });
  assert.deepEqual(patchOf(circles, { ...draftOf(circles), visibility: 'public' }), { visibility: 'public' });
  assert.deepEqual(patchOf(circles, { ...draftOf(circles), visibility: 'keep' }), {});
});

test('the format, and how stroke play is scored', () => {
  const stroke = game();
  assert.deepEqual(patchOf(stroke, pickFormat(draftOf(stroke), 'match')), { format: 'match' }, '9/9 goes by the rule itself');
  assert.deepEqual(patchOf(stroke, pickStrokeMode(draftOf(stroke), 'normal')), { scoreMode: 'normal' });
  // Another format and back again is no change.
  assert.deepEqual(patchOf(stroke, pickFormat(pickFormat(draftOf(stroke), 'skins'), 'stroke')), {});
  // A game that becomes stroke play says how it is scored: the plain way, unless 9/9 is chosen.
  const match = game({ format: 'match', scoreMode: 'normal' });
  assert.deepEqual(patchOf(match, pickFormat(draftOf(match), 'stroke')), { format: 'stroke', scoreMode: 'normal' });
  assert.deepEqual(patchOf(match, pickStrokeMode(pickFormat(draftOf(match), 'stroke'), 'comp')), { format: 'stroke', scoreMode: 'comp' });
  assert.deepEqual(allowed(match, pickStrokeMode(pickFormat(draftOf(match), 'stroke'), 'comp')).fields, { format: 'stroke', scoreMode: 'comp' });
  // How stroke play would be scored is not said of a game that is not stroke play.
  assert.deepEqual(patchOf(match, pickStrokeMode(draftOf(match), 'comp')), {});
});

test('the tee: said anew when its numbers were touched, and when the game moves', () => {
  const g = game();
  const d = draftOf(g);
  assert.deepEqual(patchOf(g, pickTee(d, 'blue')), { course: { tee: 'blue', rating: '71.4', slope: '131', par: '72' } });
  assert.deepEqual(patchOf(g, pickTee(d, 'white')), {}, 'the same tee again');
  assert.deepEqual(patchOf(g, clearTee(d)), { course: { tee: null, rating: '', slope: '', par: '' } });
  assert.deepEqual(allowed(g, clearTee(d)).fields, { course: null });
  assert.deepEqual(patchOf(g, typeCourse(d, 'slope', '128')), { course: { tee: null, rating: '69.4', slope: '128', par: '72' } });
  // Each of the four is a change by itself: a number typed over numbers typed before, and a tee named for numbers that were its own already.
  const typed = game({ course: { name: SKY, rating: 69.4, slope: 127, par: 72 } });
  const td = draftOf(typed);
  assert.deepEqual(patchOf(typed, typeCourse(td, 'rating', '69.9')), { course: { tee: null, rating: '69.9', slope: '127', par: '72' } });
  assert.deepEqual(patchOf(typed, typeCourse(td, 'slope', '128')), { course: { tee: null, rating: '69.4', slope: '128', par: '72' } });
  assert.deepEqual(patchOf(typed, typeCourse(td, 'par', '71')), { course: { tee: null, rating: '69.4', slope: '127', par: '71' } });
  assert.deepEqual(patchOf(typed, pickTee(td, 'white')), { course: { tee: 'white', rating: '69.4', slope: '127', par: '72' } });
  // Another course: its own tees, so the first one's goes with the move…
  const moved = pickCourse(d, CHINGGIS, g);
  assert.deepEqual([moved.tee, moved.rating, moved.slope, moved.par], [null, '', '', '']);
  assert.deepEqual(patchOf(g, moved), { location: CHINGGIS, course: { tee: null, rating: '', slope: '', par: '' } });
  assert.deepEqual(allowed(g, moved).fields, { location: CHINGGIS, course: null });
  // …and the new course's own tee is that course's record.
  assert.deepEqual(allowed(g, pickTee(moved, 'white')).fields, { location: CHINGGIS, course: { name: CHINGGIS, rating: 69.2, slope: 119, par: 72, tee: 'white' } });
  // A tee with the very numbers the game had is still said with the move: the record names the course they are of.
  const twin = game({ course: { name: SKY, rating: 69.2, slope: 119, par: 72, tee: 'white' } });
  const twinMoved = pickTee(pickCourse(draftOf(twin), CHINGGIS, twin), 'white');
  assert.deepEqual(patchOf(twin, twinMoved), { location: CHINGGIS, course: { tee: 'white', rating: '69.2', slope: '119', par: '72' } });
  assert.deepEqual(allowed(twin, twinMoved).fields, { location: CHINGGIS, course: { name: CHINGGIS, rating: 69.2, slope: 119, par: 72, tee: 'white' } });
  // «As it is» is never sent as an audience: it is not one.
  assert.deepEqual(patchOf(g, { ...d, visibility: 'keep' }), {});
  // There and back changes nothing: the game's own tee is back with its course.
  assert.deepEqual(pickCourse(moved, SKY, g), d);
  assert.deepEqual(patchOf(g, pickCourse(pickTee(moved, 'white'), SKY, g)), {});
  assert.equal(pickCourse(d, SKY, g), d);
});

test('the game changed under the wizard: what the organiser has not touched follows it, what they have stays', () => {
  const base = game();
  const mine = { ...draftOf(base), time: '14:30', description: 'Шинэ' };
  // Somebody joined; an admin moved the day, set the flight to five and wrote notes of their own.
  const fresh = game({ date: '2026-12-09', groupSize: 5, description: 'Админы тайлбар', groups: [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_d')]] });
  const next = rebase(mine, base, fresh);
  assert.deepEqual([next.date, next.groupSize], ['2026-12-09', 5], 'theirs to follow');
  assert.deepEqual([next.time, next.description], ['14:30', 'Шинэ'], 'the organiser\'s to keep');
  assert.deepEqual(patchOf(fresh, next), { time: '14:30', description: 'Шинэ' });
  // Nothing touched: the draft is the game again.
  assert.deepEqual(rebase(draftOf(base), base, fresh), draftOf(fresh));
  // Every field follows that way: the time, the format and its scoring, the audience.
  const other = game({ time: '07:20', format: 'match', scoreMode: 'normal', audience: 'followers' });
  const followed = rebase({ ...draftOf(base), description: 'Шинэ' }, base, other);
  assert.deepEqual([followed.time, followed.format, followed.strokeMode, followed.visibility], ['07:20', 'match', 'normal', 'followers']);
  assert.deepEqual(patchOf(other, followed), { description: 'Шинэ' });
  // Set to the very same thing meanwhile: nothing is left to change.
  assert.deepEqual(patchOf(game({ time: '14:30', description: 'Шинэ' }), rebase(mine, base, game({ time: '14:30', description: 'Шинэ' }))), {});
  // A roster that moved is no reason to touch the draft.
  assert.deepEqual(rebase(mine, base, game({ groups: [[entry('u_org')]] })), mine);
});

test('…and the tee\'s numbers go together, with the course they were chosen for', () => {
  const base = game();
  // An admin chose another tee while the organiser changed only the time: the new tee is followed, whole.
  const blue = game({ course: { name: SKY, rating: 71.4, slope: 131, par: 72, tee: 'blue' } });
  const timed = { ...draftOf(base), time: '14:30' };
  assert.deepEqual(patchOf(blue, rebase(timed, base, blue)), { time: '14:30' });
  assert.equal(rebase(timed, base, blue).tee, 'blue');
  // The organiser's own tee stays when something else changes under them…
  const gold = pickTee(draftOf(base), 'gold');
  assert.equal(rebase(gold, base, blue).tee, 'gold');
  assert.equal(rebase(gold, base, game({ date: '2026-12-09' })).rating, '67.0');
  // …but not when the game went to another course meanwhile: that tee was not chosen for it.
  const away = game({ location: CHINGGIS, course: undefined });
  assert.deepEqual(patchOf(away, rebase(gold, base, away)), {});
  // The organiser's own move keeps the tee they chose there.
  const there = pickTee(pickCourse(draftOf(base), CHINGGIS, base), 'white');
  assert.deepEqual(rebase(there, base, blue), there);
  // …whatever course the game went to meanwhile: the move is theirs, and so is its tee.
  const elsewhere = game({ location: 'Хүй долоон худаг', course: undefined });
  assert.deepEqual(rebase(there, base, elsewhere), there);
  // A game with no tee, moved by the organiser: a tee somebody gave the first course meanwhile is not the new course's.
  const bare = game({ course: undefined });
  const gone = pickCourse(draftOf(bare), CHINGGIS, bare);
  assert.deepEqual(rebase(gone, bare, base), gone);
  assert.deepEqual(allowed(base, rebase(gone, bare, base)).fields, { location: CHINGGIS, course: null });
});

// ---- Step 1 ----

test('the courses offered: the app\'s list, and the game\'s own course when it is not on it', () => {
  assert.deepEqual(coursesFor(game()).map(c => c.name), [SKY, CHINGGIS, HORIZON, ...FOREST]);
  assert.deepEqual(coursesFor(old()).map(c => c.name), [SKY, CHINGGIS, HORIZON, ...FOREST, 'Хүй долоон худаг']);
  assert.deepEqual(coursesFor(game({ location: undefined })).map(c => c.name), [SKY, CHINGGIS, HORIZON, ...FOREST]);
  assert.deepEqual(coursesFor(game({ location: '   ' })).map(c => c.name), [SKY, CHINGGIS, HORIZON, ...FOREST]);
  // The row it adds is the record's own text to the letter, so it is the one the draft has chosen.
  const spaced = game({ location: ` ${SKY}` });
  assert.deepEqual(coursesFor(spaced).map(c => c.name), [SKY, CHINGGIS, HORIZON, ...FOREST, ` ${SKY}`]);
  assert.equal(coursesFor(spaced).filter(c => c.name === draftOf(spaced).location).length, 1);
});

test('a game is not saved with its tee time gone', () => {
  const g = game();
  const d = draftOf(g);
  assert.equal(whenProblem(g, d, NOW), null);
  assert.equal(whenProblem(g, { ...d, date: '2026-12-07', time: '09:50' }, NOW), 'past');
  assert.equal(whenProblem(g, { ...d, date: '2026-12-07', time: '10:10' }, NOW), null);
  // The game itself has teed off: nothing is saved until it is moved to a time still to come.
  const teed = game({ date: '2026-12-07', time: '09:40' });
  assert.equal(whenProblem(teed, draftOf(teed), NOW), 'started');
  assert.equal(whenProblem(teed, { ...draftOf(teed), time: '09:50' }, NOW), 'past');
  assert.equal(whenProblem(teed, { ...draftOf(teed), time: '11:00' }, NOW), null);
  assert.equal(whenProblem(teed, { ...draftOf(teed), date: '2026-12-06' }, NOW), 'past', 'another day at the same time is the organiser\'s own choice');
  // What the first step says is what the save would be refused for.
  assert.deepEqual(editVerdict(teed, org, { description: 'x' }, NOW), { ok: false, why: 'past' });
  // A start that cannot be read is not «gone».
  assert.equal(whenProblem(old({ date: 'soon' }), draftOf(old({ date: 'soon' })), NOW), null);
});

test('the clock offers a game\'s own hour and minute when its lists do not have them', () => {
  const hours = ['06', '07', '08'];
  assert.deepEqual(clockChoices(hours, '05', 23), ['05', '06', '07', '08']);
  assert.deepEqual(clockChoices(hours, '21', 23), ['06', '07', '08', '21']);
  assert.equal(clockChoices(hours, '07', 23), hours);
  assert.equal(clockChoices(hours, undefined, 23), hours, 'a new game: the lists as they are');
  // What is not an hour or a minute is not offered.
  for (const own of ['9', '24', 'ab', '', '007']) assert.equal(clockChoices(hours, own, 23), hours, own);
  assert.deepEqual(clockChoices(['00', '10', '20'], '08', 59), ['00', '08', '10', '20']);
  assert.deepEqual(clockChoices(['00', '10'], '60', 59), ['00', '10']);
});

test('what the first step says of the club: a booking that stays, none made, or a course the app does not book', () => {
  // The club holds a tee time: it stays as it is, wherever the game is moved.
  assert.equal(bookingNote(booked(), draftOf(booked())), 'held');
  assert.equal(bookingNote(booked(), pickCourse(draftOf(booked()), CHINGGIS, booked())), 'held');
  // One the organiser attached by its code alone is the club's as well.
  assert.equal(bookingNote(game({ bookingCode: 'K2M9P' }), draftOf(game())), 'held');
  // The club's own course with no tee time held — never booked, or cancelled: an edit books none.
  assert.equal(bookingNote(game(), draftOf(game())), 'unbooked');
  assert.equal(bookingNote(booked({ bookingCancelled: true }), draftOf(booked())), 'unbooked');
  // The course the draft is at decides, not the one the game was at.
  assert.equal(bookingNote(game(), pickCourse(draftOf(game()), CHINGGIS, game())), 'noSheet');
  assert.equal(bookingNote(old(), draftOf(old())), 'noSheet');
  assert.equal(bookingNote(old(), pickCourse(draftOf(old()), SKY, old())), 'unbooked');
  // The booking's code is the organiser's alone.
  assert.equal(ownCode(booked(), org), 'R4B7Q');
  assert.equal(ownCode(booked(), admin), '');
  assert.equal(ownCode(game(), org), '');
  assert.equal(ownCode(booked({ bookingCode: 40127 }), org), '40127');
});

// ---- Step 2 ----

test('the flight sizes offered: one to four, and up to the game\'s own when it is larger', () => {
  assert.deepEqual(sizesFor(game()), [1, 2, 3, 4]);
  assert.deepEqual(sizesFor(game({ groupSize: 2 })), [1, 2, 3, 4]);
  assert.deepEqual(sizesFor(old()), [1, 2, 3, 4]);
  assert.deepEqual(sizesFor(game({ groupSize: 6 })), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(sizesFor(game({ groupSize: 12 })), [1, 2, 3, 4, 5, 6, 7, 8], 'never past the app\'s limit');
  const g = game();
  assert.equal(pickSize(draftOf(g), 3, g).groupSize, 3);
  assert.equal(pickSize(draftOf(g), 5, g).groupSize, 4, 'a size not offered is not taken');
});

test('the round is shown and not changed', () => {
  assert.equal(roundLabel(game(), t), '18 нүх');
  assert.equal(roundLabel(game({ holes: 'front9' }), t), '9 нүх · Эхний 9');
  assert.equal(roundLabel(game({ holes: 'back9' }), t), '9 нүх · Сүүлийн 9');
  assert.equal(roundLabel(old(), t), '18 нүх');
});

test('who may see the game: the wizard\'s three, and the game\'s own audience when V1 gave it circles', () => {
  const circles = [{ id: 'eagle', label: 'Eagle' }, { id: 'star', label: 'Star' }];
  assert.deepEqual(visibilityChoices(game(), { viewer: org, circles, t }), [
    { key: 'public', title: 'Public', sub: 'Бүх гишүүнд харагдана' },
    { key: 'followers', title: 'Followers', sub: 'Зөвхөн таныг дагадаг хүмүүст харагдана' },
    { key: 'private', title: 'Private', sub: 'Зөвхөн урьсан хүмүүс ба тоглогчдод харагдана' },
  ]);
  // An admin edits another member's game: the followers are the organiser's.
  assert.equal(visibilityChoices(game(), { viewer: admin, circles, t })[1].sub, 'Зөвхөн зохион байгуулагчийг дагадаг хүмүүст харагдана');
  // A private game has no fourth row: it is the third.
  assert.equal(visibilityChoices(game({ isPrivate: true }), { viewer: org, circles, t }).length, 3);
  assert.deepEqual(
    visibilityChoices(game({ targetCommunities: ['eagle', 'star'] }), { viewer: org, circles, t })[3],
    { key: 'keep', title: 'Eagle, Star-ийн гишүүдэд', sub: 'Одоогийн тохиргоо хэвээр үлдэнэ' },
  );
  assert.equal(visibilityChoices(game({ audience: 'followers' }), { viewer: org, circles, t }).length, 3);
});

// ---- Step 3 ----

test('the game read back as it will be', () => {
  const g = game();
  const d = { ...draftOf(g), date: '2026-12-10', time: '14:30', groupSize: 3 };
  assert.deepEqual(review(g, d, ctx), {
    where: [{ label: 'Байршил', value: SKY }, { label: 'Огноо, цаг', value: 'Пү 12/10 · 14:30' }],
    format: [
      { label: 'Нүхний тоо', value: '18 нүх' }, { label: 'Группын хүний тоо', value: '3' },
      { label: 'Хэлбэр', value: 'Stroke play' }, { label: 'Онооны горим', value: '9/9' },
    ],
    who: [{ label: 'Харагдах хүрээ', value: 'Public' }],
  });
  // 9/9 is stroke play's: another format has no such row.
  assert.deepEqual(review(g, pickFormat(d, 'match'), ctx).format.map(r => r.label), ['Нүхний тоо', 'Группын хүний тоо', 'Хэлбэр']);
  assert.equal(review(g, { ...d, visibility: 'followers' }, ctx).who[0].value, 'Followers');
  // The round is the game's own, whatever else is edited.
  const back = game({ holes: 'back9' });
  assert.equal(review(back, draftOf(back), ctx).format[0].value, '9 нүх · Сүүлийн 9');
  const invited = game({ isPrivate: true });
  assert.equal(review(invited, draftOf(invited), ctx).who[0].value, 'Private');
  assert.equal(review(g, { ...d, visibility: 'private' }, ctx).who[0].value, 'Private');
  const circle = game({ targetCommunities: ['eagle'] });
  assert.equal(review(circle, draftOf(circle), { ...ctx, circles: [{ id: 'eagle', label: 'Eagle' }] }).who[0].value, 'Eagle-ийн гишүүдэд');
});

test('what the save changes, a row each, in the order of the steps', () => {
  const g = game({ waitingList: [entry('u_w')], groups: [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_d')]] });
  const everything = pickTee(pickCourse({
    ...draftOf(g), date: '2026-12-10', time: '14:30', groupSize: 3, format: 'match', visibility: 'followers', description: 'Шинэ',
  }, CHINGGIS, g), 'white');
  assert.deepEqual(changeRows(g, allowed(g, everything), ctx), [
    { label: 'Байршил', value: `${SKY} → ${CHINGGIS}` },
    { label: 'Огноо', value: 'Мя 12/8 → Пү 12/10' },
    { label: 'Цаг', value: '10:10 → 14:30' },
    { label: 'Группын хүний тоо', value: '4 → 3' },
    { label: 'Хэлбэр', value: 'Stroke play → Match play' },
    { label: 'Онооны горим', value: '9/9 → Энгийн 18' },
    { label: 'Харагдах хүрээ', value: 'Public → Followers' },
    { label: 'Tee', value: 'White · 69.4 / 127 → White · 69.2 / 119' },
    { label: 'Тайлбар', value: 'өөрчлөгдсөн' },
  ]);
  assert.deepEqual(changeRows(g, allowed(g, draftOf(g)), ctx), []);
  // A game that moves and is given no new tee loses the first course's: the row says so.
  assert.deepEqual(changeRows(g, allowed(g, pickCourse(draftOf(g), CHINGGIS, g)), ctx)[1], { label: 'Tee', value: 'White · 69.4 / 127 → Tee сонгоогүй' });
  // Numbers typed by hand are read out as numbers.
  assert.deepEqual(
    changeRows(g, allowed(g, typeCourse(typeCourse(draftOf(g), 'rating', '70,1'), 'slope', '125')), ctx),
    [{ label: 'Tee', value: 'White · 69.4 / 127 → 70.1 / 125 · Пар 72' }],
  );
  // A game V1's form moved keeps the first course's tee and numbers: the row gives what the record holds, not the card's for that name.
  const kept = game({ location: CHINGGIS, course: { name: CHINGGIS, rating: 69.4, slope: 127, par: 72, tee: 'white' } });
  assert.deepEqual(changeRows(kept, allowed(kept, pickTee(draftOf(kept), 'white')), ctx), [{ label: 'Tee', value: 'White · 69.4 / 127 → White · 69.2 / 119' }]);
  // A tee the course's card does not have is read as numbers.
  const off = game({ course: { name: SKY, rating: 71.3, slope: 130, par: 72, tee: 'purple' } });
  assert.deepEqual(changeRows(off, allowed(off, pickTee(draftOf(off), 'white')), ctx), [{ label: 'Tee', value: '71.3 / 130 · Пар 72 → White · 69.4 / 127' }]);
  // A tee rated for women is a tee of the course too.
  const ladies = game({ course: { name: SKY, rating: 75.8, slope: 138, par: 72, tee: 'whiteLadies' } });
  assert.deepEqual(changeRows(ladies, allowed(ladies, pickTee(draftOf(ladies), 'white')), ctx), [{ label: 'Tee', value: 'White · 75.8 / 138 → White · 69.4 / 127' }]);
  // Each side is read at its own course: a tee only the new one has is named.
  const noTee = game({ location: CHINGGIS, course: undefined });
  assert.deepEqual(
    changeRows(noTee, allowed(noTee, pickTee(pickCourse(draftOf(noTee), SKY, noTee), 'black')), ctx),
    [{ label: 'Байршил', value: `${CHINGGIS} → ${SKY}` }, { label: 'Tee', value: 'Tee сонгоогүй → Black · 73.8 / 132' }],
  );
  // A record with no flight size counts four, as the game's page does.
  const sizeless = old({ groups: [[entry('u_org'), entry('u_b')]] });
  assert.deepEqual(changeRows(sizeless, allowed(sizeless, { ...draftOf(sizeless), groupSize: 3 }), ctx), [{ label: 'Группын хүний тоо', value: '4 → 3' }]);
  // A game opened to everyone says whose it was before.
  const invited = game({ isPrivate: true });
  assert.deepEqual(changeRows(invited, allowed(invited, { ...draftOf(invited), visibility: 'public' }), ctx), [{ label: 'Харагдах хүрээ', value: 'Private → Public' }]);
});

test('…and what else it does: who is told, the flights dealt again, the club given the players', () => {
  const four = [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_d')]];
  const g = booked({ groups: four, waitingList: [entry('u_w'), entry('u_w2')] });
  const d = draftOf(g);
  assert.deepEqual(changeNotes(g, allowed(g, d), org, t), []);
  assert.deepEqual(changeNotes(g, allowed(g, { ...d, time: '14:30' }), org, t), ['Тоглолтын бусад 5 хүнд мэдэгдэл очно.']);
  assert.deepEqual(changeNotes(g, allowed(g, { ...d, time: '14:30' }), admin, t), ['Тоглолтын бусад 6 хүнд мэдэгдэл очно.'], 'an admin\'s edit tells the organiser too');
  // Nobody is told of a format, the scoring or a tee.
  assert.deepEqual(changeNotes(g, allowed(g, pickFormat(d, 'skins')), org, t), ['Энэ өөрчлөлтийн талаар тоглогчдод мэдэгдэл очихгүй.']);
  assert.deepEqual(changeNotes(g, allowed(g, pickTee(d, 'blue')), org, t), ['Энэ өөрчлөлтийн талаар тоглогчдод мэдэгдэл очихгүй.']);
  // A larger flight seats one who waited, and the club's booking is given the players.
  // (The club's seats are not the wizard's to check: the organiser is told what the save does.)
  const three = booked({ groupSize: 3, groups: [four[0].slice(0, 3)], waitingList: [entry('u_w'), entry('u_w2')] });
  assert.deepEqual(changeNotes(three, allowed(three, { ...draftOf(three), groupSize: 4 }), org, t), [
    'Тоглогчдыг флайт бүрд 4 хүнээр дахин хуваана.',
    'Хүлээлгийн жагсаалтаас 1 хүн суудалтай болно.',
    'Клубын tee time-ын захиалгад тоглогчдын жагсаалтыг дахин илгээнэ.',
    'Тоглолтын бусад 4 хүнд мэдэгдэл очно.',
  ]);
  // A smaller one seats nobody new; with no booking there is no club to give anything.
  assert.deepEqual(changeNotes(g, allowed(g, { ...d, groupSize: 2 }), org, t), ['Тоглогчдыг флайт бүрд 2 хүнээр дахин хуваана.', 'Тоглолтын бусад 5 хүнд мэдэгдэл очно.']);
  const plain = game({ groupSize: 3, groups: [four[0].slice(0, 3)], waitingList: [entry('u_w')] });
  assert.deepEqual(changeNotes(plain, allowed(plain, { ...draftOf(plain), groupSize: 4 }), org, t), [
    'Тоглогчдыг флайт бүрд 4 хүнээр дахин хуваана.', 'Хүлээлгийн жагсаалтаас 1 хүн суудалтай болно.', 'Тоглолтын бусад 3 хүнд мэдэгдэл очно.',
  ]);
  // A booking the game has only the code of cannot be given players: nothing is said of the club.
  const coded = game({ bookingCode: 'K2M9P', groupSize: 3, groups: [four[0].slice(0, 3)], waitingList: [entry('u_w')] });
  assert.deepEqual(resizeNotes(coded, allowed(coded, { ...draftOf(coded), groupSize: 4 }), t), ['Тоглогчдыг флайт бүрд 4 хүнээр дахин хуваана.', 'Хүлээлгийн жагсаалтаас 1 хүн суудалтай болно.']);
  // Under the size's own chips only what the size does is said — and nothing while it is as it was.
  assert.deepEqual(resizeNotes(plain, allowed(plain, { ...draftOf(plain), groupSize: 4 }), t), ['Тоглогчдыг флайт бүрд 4 хүнээр дахин хуваана.', 'Хүлээлгийн жагсаалтаас 1 хүн суудалтай болно.']);
  assert.deepEqual(resizeNotes(g, allowed(g, { ...d, time: '14:30' }), t), []);
  assert.deepEqual(resizeNotes(g, allowed(g, d), t), []);
  // Alone in the game: there is nobody to tell, and nothing is said of it.
  const alone = game({ groups: [[entry('u_org')]] });
  assert.deepEqual(changeNotes(alone, allowed(alone, { ...draftOf(alone), time: '14:30' }), org, t), []);
});

// ---- When it could not be done ----

test('why an edit was not saved', () => {
  assert.equal(editRefusalText('gone', false, t), 'Тоглолт олдсонгүй. Устгагдсан байж магадгүй.');
  assert.equal(editRefusalText('denied', false, t), 'Тоглолтыг зөвхөн зохион байгуулагч засна.');
  assert.equal(editRefusalText('locked', false, t), 'Тоглолт эхлээд 1 цаг өнгөрсөн тул засах боломжгүй.');
  assert.equal(editRefusalText('past', false, t), 'Өнгөрсөн цагт тоглолт товлох боломжгүй!');
  assert.equal(editRefusalText('past', true, t), 'Тоглолтын эхлэх цаг өнгөрсөн байна. Засвар хадгалахын тулд цагийг хойшлуулна уу.');
  assert.equal(editRefusalText('offline', false, t), 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.');
  assert.equal(editRefusalText('busy', false, t), 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.');
  assert.equal(editRefusalText('invalid', false, t), 'Засварыг хадгалж чадсангүй. Дахин оролдоно уу.');
});

test('what deleting a game takes with it, said before it is done', () => {
  const g = game({ waitingList: [entry('u_w')] });
  assert.equal(deleteAskText(g, org, NOW, t), 'Тоглолтын бусад 3 хүнд мэдэгдэл очно.');
  assert.equal(deleteHint(g, t), 'Тоглолт бүх тоглогчийн жагсаалтаас алга болж, тэдэнд мэдэгдэл очно.');
  // A booked tee time is cancelled with it; the code is the organiser's alone.
  const b = booked();
  assert.equal(deleteAskText(b, org, NOW, t), 'Клуб дээрх tee time-ын захиалга (R4B7Q) цуцлагдана. Тоглолтын бусад 2 хүнд мэдэгдэл очно. Цуцалсан захиалгыг сэргээх боломжгүй.');
  assert.equal(deleteAskText(b, admin, NOW, t), 'Клуб дээрх tee time-ын захиалга цуцлагдана. Тоглолтын бусад 3 хүнд мэдэгдэл очно. Цуцалсан захиалгыг сэргээх боломжгүй.');
  assert.equal(deleteHint(b, t), 'Клубын tee time-ын захиалга цуцлагдаж, тоглогчдод мэдэгдэл очно.');
  // A booking the club has cancelled already is not cancelled again.
  assert.equal(deleteAskText(booked({ bookingCancelled: true }), org, NOW, t), 'Тоглолтын бусад 2 хүнд мэдэгдэл очно.');
  assert.equal(deleteHint(booked({ bookingCancelled: true }), t), deleteHint(g, t));
  // A booking the game has only the code of cannot be cancelled from here (the cancel goes by its number): said, not passed over.
  const coded = game({ bookingCode: 'K2M9P' });
  assert.equal(
    deleteAskText(coded, org, NOW, t),
    'Клуб дээрх tee time-ын захиалгыг (K2M9P) апп цуцалж чадахгүй. Захиалга хэвээр байвал клуб руу утсаар холбогдож цуцлуулна уу. Тоглолтын бусад 2 хүнд мэдэгдэл очно.',
  );
  assert.equal(
    deleteAskText(coded, admin, NOW, t),
    'Клуб дээрх tee time-ын захиалгыг апп цуцалж чадахгүй. Захиалга хэвээр байвал клуб руу утсаар холбогдож цуцлуулна уу. Тоглолтын бусад 3 хүнд мэдэгдэл очно.',
  );
  assert.equal(deleteHint(coded, t), 'Тоглолт бүх тоглогчийн жагсаалтаас алга болж, тэдэнд мэдэгдэл очно. Клубын tee time-ын захиалгыг апп цуцалж чадахгүй.');
  // …unless the club is known to have cancelled it.
  assert.equal(deleteAskText(game({ bookingCode: 'K2M9P', bookingCancelled: true }), org, NOW, t), 'Тоглолтын бусад 2 хүнд мэдэгдэл очно.');
  assert.equal(deleteHint(game({ bookingCode: 'K2M9P', bookingCancelled: true }), t), deleteHint(g, t));
  // Alone in a game with no booking: the question is all there is to say.
  assert.equal(deleteAskText(game({ groups: [[entry('u_org')]] }), org, NOW, t), '');
  // An admin's tidy of a game that teed off and nobody scored.
  const stale = game({ date: '2026-12-01' });
  assert.equal(deleteAskText(stale, admin, NOW, t), 'Оноо ороогүй өнгөрсөн тоглолт. Админы панелиас сэргээж болно. Тоглолтын бусад 3 хүнд мэдэгдэл очно.');
  // Not theirs to delete: there is nothing to ask.
  assert.equal(deleteAskText(stale, org, NOW, t), null);
  assert.equal(deleteAskText(g, { id: 'u_x' }, NOW, t), null);
});

test('why a delete did not happen', () => {
  assert.equal(deleteRefusalText('played', false, t), 'Эхэлсэн тоглолтыг устгах боломжгүй.');
  assert.equal(deleteRefusalText('denied', false, t), 'Тоглолтыг зөвхөн зохион байгуулагч устгана.');
  assert.equal(deleteRefusalText('gone', false, t), 'Тоглолт олдсонгүй. Устгагдсан байж магадгүй.');
  assert.equal(deleteRefusalText('offline', false, t), 'Интернэт холболтгүй байна. Холболтоо шалгаад дахин оролдоно уу.');
  assert.equal(deleteRefusalText('busy', false, t), 'Өмнөх өөрчлөлт дуусаагүй байна. Түр хүлээгээд дахин оролдоно уу.');
  assert.equal(deleteRefusalText('save', false, t), 'Тоглолтыг устгаж чадсангүй. Дахин оролдоно уу.');
  // The club had cancelled by then: the next try does not ask it again, and the organiser is told so.
  assert.equal(deleteRefusalText('save', true, t), 'Клубын захиалга цуцлагдсан боловч тоглолтыг устгаж чадсангүй. «Дахин оролдох» дарна уу: клуб руу дахин хандахгүй.');
});

test('the edit mode\'s words in the app\'s language', () => {
  setLang('en');
  try {
    const g = booked({ groups: [[entry('u_org'), entry('u_b'), entry('u_c'), entry('u_d')]], waitingList: [entry('u_w')] });
    const d = { ...draftOf(g), date: '2026-12-09', groupSize: 2 };
    const en = { t, lang: 'en' as const };
    assert.deepEqual(changeRows(g, allowed(g, d), en), [{ label: 'Date', value: 'Tue 12/8 → Wed 12/9' }, { label: 'Group size', value: '4 → 2' }]);
    assert.deepEqual(changeNotes(g, allowed(g, d), org, t), ['The players are dealt again, 2 to a flight.', 'A notice goes to everyone else in the game (4).']);
    const three = booked({ groupSize: 3, groups: [[entry('u_org'), entry('u_b'), entry('u_c')]], waitingList: [entry('u_w')] });
    assert.deepEqual(
      changeNotes(three, allowed(three, { ...draftOf(three), groupSize: 4 }), org, t).slice(1, 3),
      ['From the waiting list, 1 will be seated.', 'The club\'s tee-time booking is sent the players again.'],
    );
    assert.equal(changeNotes(g, allowed(g, pickFormat(draftOf(g), 'match')), org, t)[0], 'Nobody is sent a notice of this change.');
    assert.equal(review(g, d, en).where[1].value, 'Wed 12/9 · 10:10');
    assert.equal(visibilityChoices(game({ targetCommunities: ['eagle'] }), { viewer: admin, t })[3].sub, 'Stays as it is now');
    assert.equal(visibilityChoices(game(), { viewer: admin, t })[2].sub, 'Only the invited and the players see it');
    assert.equal(editRefusalText('past', true, t), 'The game\'s tee time has passed. To save a change, move it to a later time.');
    assert.equal(deleteAskText(g, org, NOW, t), 'The tee-time booking at the club (R4B7Q) is cancelled. A notice goes to everyone else in the game (4). A cancelled booking cannot be brought back.');
    const coded = game({ bookingCode: 'K2M9P' });
    assert.equal(deleteAskText(coded, org, NOW, t), 'The app cannot cancel the tee-time booking at the club (K2M9P). If it still stands, call the club to have it cancelled. A notice goes to everyone else in the game (2).');
    assert.equal(deleteAskText(coded, admin, NOW, t)?.split('. ')[0], 'The app cannot cancel the tee-time booking at the club');
    assert.equal(deleteHint(coded, t), 'The game goes from every player\'s list, and they are sent a notice. The app cannot cancel the club\'s tee-time booking.');
    assert.equal(deleteRefusalText('save', true, t), 'The club\'s booking is cancelled, but the game could not be deleted. Press “Try again”: the club is not asked a second time.');
  } finally {
    setLang('mn');
  }
});
