import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLang, t } from '../src/i18n/index.ts';
import { refusalText } from '../src/play/join-model.ts';
import { manageRefusalText, removeAskText } from '../src/play/manage-model.ts';

test('why the organiser\'s change did not happen', () => {
  assert.equal(manageRefusalText('add', { why: 'conflict', game: { time: '11:40' } }, t, 'Б. Болд'), 'Б. Болд 11:40-д өөр тоглолттой тул 2 цагийн дотор нэмэх боломжгүй.');
  assert.equal(manageRefusalText('add', { why: 'in' }, t, 'Б. Болд'), 'Б. Болд энэ тоглолтод аль хэдийн орсон байна.');
  assert.equal(manageRefusalText('add', { why: 'full' }, t, 'Б. Болд'), 'Флайт дүүрсэн байна.');
  for (const what of ['add', 'remove', 'invite'] as const) {
    assert.equal(manageRefusalText(what, { why: 'denied' }, t), 'Тоглогчдыг зөвхөн зохион байгуулагч өөрчилнө.');
    assert.equal(manageRefusalText(what, { why: 'closed' }, t), 'Тоглолт дууссан тул тоглогчдыг өөрчлөх боломжгүй.');
  }
});

test('the rest is said as a member is told it', () => {
  for (const why of ['locked', 'gone', 'offline', 'busy'] as const) {
    for (const what of ['add', 'remove', 'invite'] as const) {
      assert.equal(manageRefusalText(what, { why }, t, 'Б. Болд'), refusalText({ why }, t));
      assert.ok(manageRefusalText(what, { why }, t));
    }
  }
});

test('nothing is said when the player is already out of the game, or is not new to the list of the invited', () => {
  assert.equal(manageRefusalText('remove', { why: 'out' }, t, 'Б. Болд'), null);
  assert.equal(manageRefusalText('remove', { why: 'in' }, t, 'Б. Болд'), null);
  assert.equal(manageRefusalText('invite', { why: 'in' }, t), null);
});

test('what is said before a player is removed: what they give up, who takes the seat, and that nobody tells them', () => {
  const seat = { name: 'Б. Болд', from: 'seat' as const, next: false };
  assert.equal(removeAskText(seat, false, t), 'Б. Болд тоглолтоос хасагдаж, суудал нь суларна. Түүнд мэдэгдэл очихгүй.');
  assert.equal(removeAskText(seat, true, t), 'Б. Болд тоглолтоос хасагдаж, tee time-ын захиалгаас нэр нь хасагдана. Түүнд мэдэгдэл очихгүй.');
  assert.equal(
    removeAskText({ ...seat, next: true }, true, t),
    'Б. Болд тоглолтоос хасагдаж, tee time-ын захиалгаас нэр нь хасагдана. Хүлээлгийн жагсаалтын эхний хүн суудалд нь орно. Түүнд мэдэгдэл очихгүй.',
  );
  // One who only waits has no seat on the booking to lose, booked or not.
  const waiting = { name: 'Б. Болд', from: 'waiting' as const, next: false };
  assert.equal(removeAskText(waiting, true, t), 'Б. Болд хүлээлгийн жагсаалтаас хасагдана. Түүнд мэдэгдэл очихгүй.');
  assert.equal(removeAskText(waiting, false, t), removeAskText(waiting, true, t));
});

test('the organiser\'s words in the app\'s language', () => {
  setLang('en');
  try {
    assert.equal(manageRefusalText('add', { why: 'conflict', game: { time: '11:40' } }, t, 'B. Bold'), 'B. Bold has another game at 11:40, so they cannot be added to one within 2 hours of it.');
    assert.equal(manageRefusalText('add', { why: 'in' }, t, 'B. Bold'), 'B. Bold is already in this game.');
    assert.equal(manageRefusalText('remove', { why: 'closed' }, t), 'The game is over, so its players cannot be changed.');
    assert.equal(
      removeAskText({ name: 'B. Bold', from: 'seat', next: true }, true, t),
      'B. Bold comes out of the game and off the tee-time booking. The first member on the waiting list takes the seat. They are not sent a notice.',
    );
    assert.equal(removeAskText({ name: 'B. Bold', from: 'waiting', next: false }, false, t), 'B. Bold comes off the waiting list. They are not sent a notice.');
  } finally {
    setLang('mn');
  }
});
