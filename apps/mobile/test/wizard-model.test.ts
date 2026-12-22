import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '@ubgolf/core/game-create';
import { setLang, t } from '../src/i18n/index.ts';
import {
  COURSES, FORMAT_CHOICES, MONTHS_AHEAD, bookable, canTurn, clearSlot, clearTee, courseProblem, courseWords, dayOf, feeLine, feeOf,
  formatName, hasScoreMode, holesChip, holesLong, holesOffered, inviteLists, invitedInitials, isSearch, matchesName,
  monthGrid, monthShift, monthTitle, needsReprice, newDraft, person, pickAudience, pickCourse, pickDate, pickFormat,
  pickHoles, pickSize, pickSlot, pickStrokeMode, pickTee, pickTime, repriced, review, scoreMode, scoreModeName,
  setInvited, sheetHoles, sizesOffered, skipBooking, slotLine, slotParts, submitLabel, teeChoices, teeLabel, timeLabel, toForm, troubleOf,
  typeCourse, wantBooking, weekHeads, whereProblem, type Draft, type Failed, type TeeSlot,
} from '../src/create/wizard-model.ts';

const NOW = new Date('2026-12-07T10:00:00').getTime();   // a Monday morning
const SKY = 'Sky Resort Golf Club';
const CK = 'Chinggis Khaan Golf Course';
const HORIZON = 'Horizon Hills Golf & Country Club';
const T1: TeeSlot = { slotId: 's-1010-1', time: '10:10', status: 'available', startTee: 1, teeLabel: 'T1', price: 180000, spotsLeft: 3 };
const T10: TeeSlot = { slotId: 's-1010-10', time: '10:10', status: 'available', startTee: 10, teeLabel: 'T10', price: 150000, spotsLeft: 4 };
const LATE: TeeSlot = { slotId: 's-1620-1', time: '16:20', status: 'available', startTee: 1, price: 90000, spotsLeft: 5 };
const draft = (over: Partial<Draft> = {}): Draft => ({ ...newDraft(NOW), ...over });

test('the wizard opens on V1\'s form: the club\'s course, today, 18 holes, stroke play 9/9, four, open to all', () => {
  assert.deepEqual(newDraft(NOW), {
    location: SKY, date: '2026-12-07', time: '08:00', slot: null, slotHoles: null, slotEverPicked: false, noBooking: false,
    holes: 'full18', groupSize: 4, flights: 1, format: 'stroke', strokeMode: 'comp', audience: 'public', invitedIds: [],
    tee: null, rating: '', slope: '', par: '', description: '',
  });
  assert.deepEqual(COURSES.map(c => c.name), [SKY, CK, HORIZON, 'Forest City Classic Golf Course', 'Forest City Legacy Golf Course']);
  assert.equal(dayOf(new Date('2026-01-05T23:30:00')), '2026-01-05');
});

// ---- Step 1 ----

test('a tee time gives the game its time and the group its size', () => {
  const d = pickSlot(draft({ date: '2026-12-08' }), T10, 18);
  assert.equal(d.time, '10:10');
  assert.equal(d.slot, T10);
  assert.equal(d.slotHoles, 18);
  assert.equal(d.slotEverPicked, true);
  assert.equal(d.groupSize, 4);
  // Three seats left: a group of three, and three is the most it can be.
  const three = pickSlot(draft(), T1, 18);
  assert.equal(three.groupSize, 3);
  assert.deepEqual(sizesOffered(three), [1, 2, 3]);
  assert.equal(pickSize(three, 4), three);
  assert.equal(pickSize(three, 2).groupSize, 2);
  // The club's own flight of five on an empty tee time.
  assert.equal(pickSlot(draft(), LATE, 18).groupSize, 5);
  // A tee time that does not say its seats leaves the group as it was.
  assert.equal(pickSlot(draft({ groupSize: 2 }), { ...T10, spotsLeft: undefined }, 18).groupSize, 2);
});

test('another day or another course drops the tee time, and the group is four at most again', () => {
  const picked = pickSlot(draft(), LATE, 18);
  const moved = pickDate(picked, '2026-12-09');
  assert.equal(moved.slot, null);
  assert.equal(moved.slotHoles, null);
  assert.equal(moved.slotEverPicked, true);   // it was picked once: the question says it was lost
  assert.equal(moved.time, '16:20');
  assert.equal(moved.groupSize, 4);
  assert.equal(pickDate(picked, picked.date), picked);

  const rated = pickTee(picked, 'white');
  const away = pickCourse(rated, CK);
  assert.equal(away.location, CK);
  assert.equal(away.slot, null);
  assert.deepEqual([away.tee, away.rating, away.slope, away.par], [null, '', '', '']);   // a rating is one course's
  assert.equal(pickCourse(rated, SKY), rated);
  assert.equal(clearSlot(picked).slot, null);
  assert.equal(clearSlot(picked).groupSize, 4);
});

test('the time field: the tee time, the clock\'s time, or the ask to pick one', () => {
  assert.equal(timeLabel(draft(), t), 'Слот сонгох');
  assert.equal(timeLabel(pickSlot(draft(), T1, 18), t), '10:10 · T1');
  assert.equal(timeLabel(pickSlot(draft(), { ...LATE, teeLabel: undefined }, 18), t), '16:20 · T1');
  assert.equal(timeLabel(pickCourse(draft(), CK), t), '08:00');
  assert.equal(timeLabel(skipBooking(draft()), t), '08:00');
});

test('the green fee is the picked tee time\'s price, the organiser\'s own seat', () => {
  assert.equal(feeOf(draft()), null);
  assert.equal(feeOf(pickSlot(draft(), T10, 18)), 150000);
  assert.equal(feeLine(pickSlot(draft(), T10, 18), t), 'Таны green fee: 150,000₮');
  assert.equal(feeLine(pickSlot(draft(), { ...T10, price: 0 }, 18), t), null);
  assert.equal(slotLine(T10, t), 'T10 · 150,000₮ · 4 сул');
  assert.equal(slotLine({ slotId: 1, time: '09:00', startTee: 1 }, t), 'T1');
  assert.deepEqual(slotParts(T10, t), { tee: 'T10', price: '150,000₮', seats: '4 сул' });
  assert.deepEqual(slotParts({ slotId: 1, time: '09:00', startTee: 1, price: 0 }, t), { tee: 'T1', price: null, seats: null });
});

test('step 1 stops at the club\'s course with no tee time, and at a time already gone', () => {
  assert.equal(whereProblem(draft(), NOW), 'needSlot');
  assert.equal(whereProblem(pickSlot(draft(), T10, 18), NOW), null);          // 10:10 today, at 10:00
  assert.equal(whereProblem(pickSlot(draft(), T10, 18), NOW + 11 * 60000), 'past');
  // The organiser booked by phone: no tee time is asked for, the clock's time is checked.
  const byPhone = skipBooking(pickSlot(draft(), T1, 18));
  assert.equal(byPhone.noBooking, true);
  assert.equal(byPhone.slot, null);
  assert.equal(byPhone.groupSize, 3);
  assert.equal(whereProblem(pickTime(byPhone, '14:00'), NOW), null);
  assert.equal(whereProblem(pickTime(byPhone, '09:50'), NOW), 'past');
  assert.equal(whereProblem(wantBooking(byPhone), NOW), 'needSlot');
  assert.equal(pickSlot(byPhone, T10, 18).noBooking, false);
  // Another course never asks for a tee time.
  assert.equal(bookable(pickCourse(draft(), CK)), false);
  assert.equal(whereProblem(pickCourse(draft(), CK), NOW), 'past');           // 08:00 today has gone
  assert.equal(whereProblem(pickDate(pickCourse(draft(), CK), '2026-12-08'), NOW), null);
});

// ---- The calendar ----

test('the calendar: weeks from Monday, no day before today', () => {
  assert.deepEqual(weekHeads('mn'), ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня']);
  assert.deepEqual(weekHeads('en'), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  const dec = monthGrid(2026, 11, { today: '2026-12-07', chosen: '2026-12-08' });
  assert.equal(dec.length, 5);
  assert.deepEqual(dec[0].map(c => c?.day ?? null), [null, 1, 2, 3, 4, 5, 6]);       // 1 December 2026 is a Tuesday
  assert.deepEqual(dec[4].map(c => c?.day ?? null), [28, 29, 30, 31, null, null, null]);
  const cell = (day: number) => dec.flat().find(c => c?.day === day)!;
  assert.deepEqual(cell(6), { date: '2026-12-06', day: 6, off: true, chosen: false, today: false });
  assert.deepEqual(cell(7), { date: '2026-12-07', day: 7, off: false, chosen: false, today: true });
  assert.deepEqual(cell(8), { date: '2026-12-08', day: 8, off: false, chosen: true, today: false });
  // A month that starts on a Monday has no empty lead; February 2027 is four full weeks.
  assert.deepEqual(monthGrid(2027, 1, { today: '2026-12-07' }).map(w => w.filter(Boolean).length), [7, 7, 7, 7]);
  assert.equal(monthTitle(2026, 11, t), '2026 оны 12-р сар');
  setLang('en');
  assert.equal(monthTitle(2026, 11, t), 'December 2026');
  setLang('mn');
});

test('the calendar turns from this month to a year ahead', () => {
  assert.deepEqual(monthShift(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(monthShift(2027, 0, -1), { year: 2026, month: 11 });
  assert.equal(canTurn(2026, 11, -1, '2026-12-07'), false);
  assert.equal(canTurn(2026, 11, 1, '2026-12-07'), true);
  assert.equal(canTurn(2027, 10, 1, '2026-12-07'), true);     // to December 2027: twelve months on
  assert.equal(canTurn(2027, 11, 1, '2026-12-07'), false);
  assert.equal(MONTHS_AHEAD, 12);
});

// ---- Step 2 ----

test('the rounds: 18 or 9, and the back nine from 16:00; too early for it and the game is 18 again', () => {
  assert.deepEqual(holesOffered(draft()), ['full18', 'front9']);
  const late = pickSlot(draft(), LATE, 18);
  assert.deepEqual(holesOffered(late), ['full18', 'front9', 'back9']);
  // Two rounds are «18 нүх» and «9 нүх»; with the back nine offered the two nines are told apart.
  assert.deepEqual(holesOffered(draft()).map(h => holesChip(h, t, holesOffered(draft()))), ['18 нүх', '9 нүх']);
  assert.deepEqual(holesOffered(late).map(h => holesChip(h, t, holesOffered(late))), ['18 нүх', 'Эхний 9', 'Сүүлийн 9']);
  assert.equal(holesChip('front9', t), '9 нүх');
  const back = pickHoles(late, 'back9');
  assert.equal(back.holes, 'back9');
  assert.equal(pickHoles(draft(), 'back9').holes, 'full18');            // not offered at 08:00
  assert.equal(pickSlot(back, T10, 9).holes, 'full18');                 // a morning tee time
  assert.equal(pickTime(pickHoles(pickTime(pickCourse(draft(), CK), '16:30'), 'back9'), '15:50').holes, 'full18');
  assert.equal(pickTime(pickHoles(pickTime(pickCourse(draft(), CK), '16:30'), 'front9'), '15:50').holes, 'front9');
  assert.equal(holesLong('full18', t), '18 нүх');
  assert.equal(holesLong('front9', t), '9 нүх · Эхний 9');             // as a game's page writes it
  assert.equal(holesLong('back9', t), '9 нүх · Сүүлийн 9');
});

test('a tee time is priced for a round: after 18 ↔ 9 it is read off the other sheet, or it goes', () => {
  const d = pickSlot(draft(), T10, 18);
  assert.equal(needsReprice(d), false);
  const nine = pickHoles(d, 'front9');
  assert.equal(sheetHoles(nine), 9);
  assert.equal(needsReprice(nine), true);
  assert.equal(needsReprice(pickHoles(nine, 'full18')), false);
  assert.equal(needsReprice(draft()), false);

  // On the nine-hole sheet it costs less and seats fewer: the price follows, the group shrinks to fit.
  const sheet = [{ ...T10, price: 90000, spotsLeft: 2 }, T1];
  const priced = repriced(nine, sheet);
  assert.equal(priced.gone, null);
  assert.equal(priced.draft.slot?.price, 90000);
  assert.equal(priced.draft.slotHoles, 9);
  assert.equal(priced.draft.groupSize, 2);
  assert.equal(needsReprice(priced.draft), false);
  assert.equal(pickHoles(priced.draft, 'full18').slotHoles, 9);        // …and back needs the 18-hole sheet again

  // Not sold for nine holes then: the tee time goes, the nine holes stay, and the organiser is told which time.
  const lost = repriced(nine, [T1, { ...T10, status: 'unavailable', unavailableReason: 'holes_time_restricted' }]);
  assert.equal(lost.gone, '10:10');
  assert.equal(lost.draft.slot, null);
  assert.equal(lost.draft.holes, 'front9');
  assert.equal(lost.draft.slotEverPicked, true);
  assert.deepEqual(repriced(draft(), sheet), { draft: draft(), gone: null });
});

test('9/9 is stroke play\'s: another format scores the plain way, and stroke play remembers what it was set to', () => {
  const d = draft();
  assert.equal(hasScoreMode(d), true);
  assert.equal(scoreMode(d), 'comp');
  const match = pickFormat(d, 'match');
  assert.equal(hasScoreMode(match), false);
  assert.equal(scoreMode(match), 'normal');
  assert.equal(scoreMode(pickFormat(match, 'stroke')), 'comp');
  const plain = pickStrokeMode(d, 'normal');
  assert.equal(scoreMode(pickFormat(pickFormat(plain, 'skins'), 'stroke')), 'normal');
  assert.equal(pickFormat(d, 'croquet'), d);
  assert.deepEqual(FORMAT_CHOICES, ['stroke', 'match', 'skins', 'stableford', 'scramble', 'fourball', 'foursome']);
  assert.deepEqual(FORMAT_CHOICES.map(f => formatName(f, t)), ['Stroke play', 'Match play', 'Skins', 'Stableford', 'Scramble', 'Four-Ball', 'Foursomes']);
  assert.equal(scoreModeName('comp', t), '9/9');
  assert.equal(scoreModeName('normal', t), 'Энгийн 18');
});

test('the picker: the followed first; others only once a name is searched', () => {
  const followed = [{ id: 'a', firstName: 'Болд', lastName: 'Ганбаатар', username: 'bold_g' }, { id: 'b', username: 'Sarnai' }];
  const found = [{ id: 'a', firstName: 'Болд', lastName: 'Ганбаатар', username: 'bold_g' }, { id: 'c', firstName: 'Болормаа', lastName: 'Дорж', username: 'boloroo' }, { id: 'd', username: 'Ganaa' }];
  assert.deepEqual(person(followed[0]), { id: 'a', name: 'Г. Болд', sub: 'bold_g', initials: 'ГБ' });
  assert.deepEqual(person(followed[1]), { id: 'b', name: 'Sarnai', sub: '', initials: 'S' });

  const idle = inviteLists({ followed, found, text: '' });
  assert.deepEqual(idle.followed.map(p => p.id).sort(), ['a', 'b']);
  assert.deepEqual(idle.others, []);
  // A list runs by given name — «Г. Болд» stands under Б — whatever order the records came in.
  const three = [
    { id: 'x', firstName: 'Тэмүүлэн', lastName: 'Бат' }, { id: 'y', firstName: 'Анар', lastName: 'Цэнд' }, { id: 'z', firstName: 'Болд', lastName: 'Ганбаатар' },
  ];
  assert.deepEqual(inviteLists({ followed: three, found: [], text: '' }).followed.map(p => p.name), ['Ц. Анар', 'Г. Болд', 'Б. Тэмүүлэн']);
  assert.deepEqual(three.map(m => m.id), ['x', 'y', 'z']);   // what was passed in is left as it was
  assert.deepEqual(inviteLists({ followed: [], found: three, text: 'ба' }).others.map(p => p.id), ['z', 'x']);   // Ганбаатар, Бат
  // A name that begins with what is typed comes before one it only turns up in.
  const bats = [
    { id: 'p', firstName: 'Ганбат', lastName: 'Дорж' }, { id: 'q', firstName: 'Батболд', lastName: 'Сүрэн' },
    { id: 'r', firstName: 'Анар', lastName: 'Батсүх' }, { id: 's', username: 'BatGolfer' }, { id: 'u', firstName: 'Бат', lastName: 'Наран' },
  ];
  assert.deepEqual(inviteLists({ followed: [], found: bats, text: 'бат' }).others.map(p => p.name), ['Н. Бат', 'С. Батболд', 'Б. Анар', 'Д. Ганбат']);
  assert.deepEqual(inviteLists({ followed: [], found: bats, text: 'BAT' }).others.map(p => p.name), ['BatGolfer']);
  assert.deepEqual(inviteLists({ followed, found, text: 'б' }).others, []);        // one letter is not a search yet
  const bol = inviteLists({ followed, found, text: ' Бол ' });
  assert.deepEqual(bol.followed.map(p => p.id), ['a']);
  assert.deepEqual(bol.others.map(p => p.id), ['c']);                               // a followed member is not listed twice
  assert.equal(isSearch('бо'), true);
  assert.equal(isSearch(' б '), false);

  assert.equal(matchesName(found[1], 'дорж бол'), true);     // family name first
  assert.equal(matchesName(found[1], 'Болормаа Д'), true);   // …or the given name
  assert.equal(matchesName(found[1], 'BOLOR'), true);        // the username, any case
  assert.equal(matchesName(found[1], 'ганаа'), false);
  assert.equal(matchesName(null, ''), true);

  assert.deepEqual(invitedInitials(['a', 'zz'], { a: followed[0] }), ['ГБ', '?']);
  assert.deepEqual(setInvited(draft(), ['a', '', 'b', 'a']).invitedIds, ['a', 'b']);
  assert.equal(pickAudience(draft(), 'followers').audience, 'followers');
});

// ---- Step 3 ----

test('the tees: named by colour, listed by whose rating it is', () => {
  const sky = teeChoices(SKY);
  assert.equal(sky.count, 9);
  assert.deepEqual(sky.men.map(x => x.label), ['Black · 73.8 / 132', 'Blue · 71.4 / 131', 'White · 69.4 / 127', 'Gold · 67.0 / 121', 'Red · 64.3 / 111']);
  assert.deepEqual(sky.women.map(x => x.label), ['Blue · 78.6 / 143', 'White · 75.8 / 138', 'Gold · 72.8 / 134', 'Red · 69.1 / 122']);
  assert.deepEqual(sky.women.map(x => x.key), ['blueLadies', 'whiteLadies', 'goldLadies', 'red']);
  for (const tee of [...sky.men, ...sky.women]) assert.doesNotMatch(tee.label, /\(L\)|ladies|эмэгтэй/i);
  assert.equal(teeChoices(CK).count, 4);
  assert.deepEqual(teeChoices('Somewhere else'), { men: [], women: [], count: 0 });
});

test('a tee fills the three numbers; a number typed by hand is no longer that tee', () => {
  const d = pickTee(draft(), 'white');
  assert.deepEqual([d.tee, d.rating, d.slope, d.par], ['white', '69.4', '127', '72']);
  assert.equal(teeLabel(d, t), 'White · 69.4 / 127');
  assert.equal(teeLabel(pickTee(draft(), 'whiteLadies'), t), 'White · 75.8 / 138');
  assert.equal(teeLabel(draft(), t), 'Tee сонгоогүй');
  // The line gives the numbers the draft holds: a game opened to be edited may keep others than the card now has for its tee.
  assert.equal(teeLabel({ ...d, rating: '70.2', slope: '131' }, t), 'White · 70.2 / 131');
  assert.equal(teeLabel({ ...d, location: CK }, t), 'White · 69.4 / 127');
  assert.equal(teeLabel({ ...d, location: 'Somewhere else' }, t), 'Tee сонгоогүй');
  // A Course Rating is written to one decimal place, whole or not; the game still saves the number.
  const gold = pickTee(draft(), 'gold');
  assert.deepEqual([gold.rating, gold.slope, teeLabel(gold, t)], ['67.0', '121', 'Gold · 67.0 / 121']);
  assert.equal(newGame({ id: 'g1', now: NOW, organiser: { id: 'u' }, form: toForm(gold) }).course?.rating, 67);
  assert.equal(pickTee(draft(), 'purple').tee, null);
  const typed = typeCourse(d, 'rating', '70,1x');
  assert.deepEqual([typed.tee, typed.rating], [null, '70.1']);
  assert.equal(typeCourse(d, 'slope', '12a8').slope, '128');
  assert.equal(typeCourse(d, 'par', '7.1').par, '71');
  // «No tee» after all: the numbers that tee brought go with it.
  const none = clearTee(d);
  assert.deepEqual([none.tee, none.rating, none.slope, none.par], [null, '', '', '']);
  assert.equal(courseProblem(none), null);
});

test('the rating goes on a game whole and within what a rating can be, or not at all', () => {
  assert.equal(courseProblem(draft()), null);
  assert.equal(courseProblem(pickTee(draft(), 'white')), null);
  assert.equal(courseProblem(draft({ rating: '69.4' })), 'partial');
  assert.equal(courseProblem(draft({ rating: '69.4', slope: '127' })), 'partial');
  assert.equal(courseProblem(draft({ rating: '49.9', slope: '127', par: '72' })), 'range');
  assert.equal(courseProblem(draft({ rating: '69.4', slope: '156', par: '72' })), 'range');
  assert.equal(courseProblem(draft({ rating: '69.4', slope: '127', par: '26' })), 'range');
  assert.equal(courseProblem(draft({ rating: '6.9.4', slope: '127', par: '72' })), 'range');
  assert.equal(courseProblem(draft({ rating: '50', slope: '55', par: '27' })), null);
  assert.equal(courseProblem(draft({ rating: '90', slope: '155', par: '80' })), null);
  assert.deepEqual(courseWords(true), { cr: 'Course Rating™', sr: 'Slope Rating™' });
  assert.deepEqual(courseWords(false), { cr: 'Course Rating', sr: 'Slope Rating' });
});

test('step 3 reads everything back', () => {
  const members = { u_b: { firstName: 'Болд', lastName: 'Ганбаатар' }, u_s: { username: 'Sarnai Naran' } };
  const d = setInvited(pickTee(pickSlot(draft({ date: '2026-12-10' }), T1, 18), 'white'), ['u_b', 'u_s', 'u_x']);
  assert.deepEqual(review(d, { members, t, lang: 'mn' }), {
    where: [{ label: 'Байршил', value: SKY }, { label: 'Огноо, цаг', value: 'Пү 12/10 · 10:10 · T1' }],
    format: [
      { label: 'Нүхний тоо', value: '18 нүх' }, { label: 'Группын хүний тоо', value: '3' },
      { label: 'Хэлбэр', value: 'Stroke play' }, { label: 'Онооны горим', value: '9/9' },
    ],
    who: [{ label: 'Харагдах хүрээ', value: 'Public' }, { label: 'Урилга илгээх', value: '3 хүн · ГБ, SN, ?' }],
  });
  // No tee time at the club's course says so; another format has no scoring mode; nobody invited.
  const other = review(pickAudience(pickFormat(pickTime(skipBooking(draft({ date: '2026-12-10' })), '14:30'), 'fourball'), 'followers'), { members, t, lang: 'mn' });
  assert.equal(other.where[1].value, 'Пү 12/10 · 14:30 · захиалгагүй');
  assert.deepEqual(other.format.map(r => r.value), ['18 нүх', '4', 'Four-Ball']);
  assert.deepEqual(other.who.map(r => r.value), ['Followers', '—']);
  assert.equal(review(pickDate(pickCourse(draft(), CK), '2026-12-10'), { members, t, lang: 'mn' }).where[1].value, 'Пү 12/10 · 08:00');
  // A tee time that went (the club refused it, the round changed) is not «no booking»: one still has to be picked.
  assert.equal(review(clearSlot(d), { members, t, lang: 'mn' }).where[1].value, 'Пү 12/10 · цаг сонгоогүй');
});

// ---- The record ----

test('what the wizard hands over becomes the record V1 saves for the same choices', () => {
  const me = { id: 'u_me', username: 'Temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат' };
  const d = setInvited(pickTee(pickSlot(pickDate(draft(), '2026-12-08'), T10, 18), 'white'), ['u_friend']);
  const game = newGame({
    id: 'g_1796637600000_f9tf', now: NOW, organiser: me, form: toForm(d),
    booked: { bookingCode: 'K7Q2M', bookingId: 'bk-501', bookingSlotId: d.slot!.slotId }, booking: { status: 'confirmed', source: 'app' },
  });
  // V1 on main, 2026-12-07 (scripts/test-game-create.mjs holds the same record).
  assert.deepEqual(game, {
    id: 'g_1796637600000_f9tf', createdBy: 'u_me', creatorName: 'Temuulen', date: '2026-12-08', time: '10:10',
    location: SKY, description: '', groupSize: 4, holes: 'full18', scoreMode: 'comp', format: 'stroke',
    course: { name: SKY, rating: 69.4, slope: 127, par: 72, tee: 'white' },
    groups: [[{ id: 'u_me', name: 'Temuulen', joinedAt: NOW }]],
    waitingList: [], createdAt: NOW, status: 'open', isPrivate: false, targetCommunities: [], invitedIds: ['u_friend'],
    bookingCode: 'K7Q2M', bookingId: 'bk-501', bookingSlotId: 's-1010-10', booking: { status: 'confirmed', source: 'app' },
  });

  // Another course, the back nine, match play, a note: V1's record but for «invited only», which V2 does not offer.
  const away = { ...pickFormat(pickSize(pickHoles(pickTime(pickDate(pickCourse(draft(), CK), '2026-12-09'), '16:20'), 'back9'), 2), 'match'), description: '  Clubhouse 15:50 <b>sharp</b>  ' };
  assert.deepEqual(newGame({ id: 'g_1796637600000_f9tf', now: NOW, organiser: me, form: toForm(away) }), {
    id: 'g_1796637600000_f9tf', createdBy: 'u_me', creatorName: 'Temuulen', date: '2026-12-09', time: '16:20',
    location: CK, description: 'Clubhouse 15:50 <b>sharp</b>', groupSize: 2, holes: 'back9', scoreMode: 'normal', format: 'match',
    groups: [[{ id: 'u_me', name: 'Temuulen', joinedAt: NOW }]],
    waitingList: [], createdAt: NOW, status: 'open', isPrivate: false, targetCommunities: [], invitedIds: [],
  });

  // For the organiser's followers: the one field V2 adds, which V1 reads too.
  const forFollowers = newGame({ id: 'g1', now: NOW, organiser: me, form: toForm(pickAudience(away, 'followers')) });
  assert.equal(forFollowers.audience, 'followers');
  assert.equal(forFollowers.isPrivate, false);
  // For the invited only (the owner's word of 2026-12-20): V1's own `isPrivate`, no `audience`.
  const forInvited = newGame({ id: 'g1', now: NOW, organiser: me, form: toForm(pickAudience(away, 'private')) });
  assert.equal(forInvited.isPrivate, true);
  assert.equal(forInvited.audience, undefined);
});

// ---- When it could not be made ----

test('what the member is told when a game was not made, and what they can do next', () => {
  const plain = { step: null, action: null, dropSlot: false };
  // The time went by while the steps were filled: back to the step that sets it.
  assert.deepEqual(troubleOf({ ok: false, why: 'past' }, t), { ...plain, step: 1, text: 'Өнгөрсөн цагт тоглолт үүсгэх боломжгүй!' });
  assert.deepEqual(troubleOf({ ok: false, why: 'conflict', game: { id: 'g0' } }, t), { ...plain, text: 'Таны өөр нэг тоглолт ойролцоо цагт байна!' });

  // The club refused the hold: that tee time is gone, another is offered.
  const refused: Failed = { ok: false, why: 'booking', step: 'hold', message: 'Slot is no longer available', code: 'SLOT_UNAVAILABLE', status: 409 };
  assert.deepEqual(troubleOf(refused, t), {
    step: null, action: 'pickTime', dropSlot: true, text: 'Захиалга амжилтгүй болсон: Slot is no longer available. Тоглолт үүсээгүй.',
  });
  // Held but not confirmed: the club says why; the tee time is not taken off the form.
  assert.deepEqual(troubleOf({ ...refused, step: 'confirm', message: 'customer.phone is required', status: 400 }, t), {
    ...plain, text: 'Захиалга амжилтгүй болсон: customer.phone is required. Тоглолт үүсээгүй.',
  });

  // No answer at all is the connection, not a refusal. Before the hold nothing was made…
  const silent: Failed = { ok: false, why: 'booking', step: 'hold', message: 'timeout', code: null, status: null };
  assert.deepEqual(troubleOf(silent, t), { ...plain, text: 'Сүлжээний алдаа. Холболтоо шалгаад дахин оролдоно уу. Тоглолт үүсээгүй.' });
  // …at the confirmation nobody knows whether the club booked it. «Try again» could book it twice:
  // the tee time comes off the form, and no other one is offered in the same breath.
  const unsure = troubleOf({ ...silent, step: 'confirm' }, t);
  assert.match(unsure.text, /захиалга үүссэн эсэх нь тодорхойгүй/);
  assert.match(unsure.text, /клубээс лавлана уу/);
  assert.doesNotMatch(unsure.text, /дахин оролдоно уу/);
  assert.deepEqual({ ...unsure, text: '' }, { ...plain, dropSlot: true, text: '' });

  // An answer that only says the club's system failed (the function passing the request on answers 502
  // when the club's reply cannot be read) is no refusal either: the request may have been carried out.
  const failed: Failed = { ok: false, why: 'booking', step: 'confirm', message: 'Unexpected token < in JSON', code: null, status: 502 };
  assert.deepEqual(troubleOf(failed, t), unsure);
  assert.deepEqual(troubleOf({ ...failed, message: '504', status: 504 }, t), unsure);
  // At the hold nothing is booked yet: the tee time stays, and the member is asked to wait, not to check their connection.
  assert.deepEqual(troubleOf({ ...failed, step: 'hold' }, t), {
    ...plain, text: 'Клубын захиалгын систем хариу өгсөнгүй. Түр хүлээгээд дахин оролдоно уу. Тоглолт үүсээгүй.',
  });
  // A refusal the club gives a reason for (4xx) is still a refusal, at either step.
  assert.equal(troubleOf({ ...failed, message: 'Hold expired', status: 410 }, t).dropSlot, false);
  assert.equal(troubleOf({ ...failed, step: 'hold', message: 'Slot is no longer available', status: 409 }, t).action, 'pickTime');

  // The tee time is booked and the game is not saved: the code is shown, and the same game is saved again.
  const resume = { id: 'g1', now: NOW, log: [], booked: { bookingCode: 'K7Q2M', bookingId: 'bk-501', bookingSlotId: 's1' }, booking: { status: 'confirmed', source: 'app' } };
  const unsaved = troubleOf({ ok: false, why: 'save', message: 'PERMISSION_DENIED', bookingCode: 'K7Q2M', resume }, t);
  assert.equal(unsaved.action, 'saveAgain');
  assert.match(unsaved.text, /\(K7Q2M\)/);
  // A booking with no code of the member's own is named by the club's id.
  assert.match(troubleOf({ ok: false, why: 'save', message: 'x', bookingCode: null, resume: { ...resume, booked: { ...resume.booked, bookingCode: null } } }, t).text, /\(bk-501\)/);
  // Nothing was booked: a plain failure, tried again from the start.
  assert.deepEqual(troubleOf({ ok: false, why: 'save', message: 'x', bookingCode: null, resume: { ...resume, booked: null, booking: null } }, t), {
    ...plain, text: 'Тоглолтыг хадгалж чадсангүй. Дахин оролдоно уу.',
  });
});

test('the last button says what pressing it does, or what is being waited on', () => {
  assert.equal(submitLabel({ busy: null, resuming: false }, t), 'Тоглолт үүсгэх');
  assert.equal(submitLabel({ busy: null, resuming: true }, t), 'Дахин хадгалах');
  assert.equal(submitLabel({ busy: 'booking', resuming: false }, t), 'Захиалга үүсгэж байна…');
  assert.equal(submitLabel({ busy: 'saving', resuming: true }, t), 'Тоглолт үүсгэж байна…');
});
