import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deviceKey, keepText, keptRole, listedDevice, type DeviceEntry, type DeviceIo } from '../src/data/listed-device.ts';

const NOW = 1_796_000_000_000;
const turn = () => new Promise(resolve => setImmediate(resolve));

/** A stand-in for the database's list and the phone's storage: what they hold, what was asked of them, and a way to make them fail. */
function phone(start: { list?: Record<string, unknown>; kept?: string | null } = {}) {
  const list = new Map<string, unknown>(Object.entries(start.list ?? {}));
  const state = {
    kept: start.kept ?? null as string | null,
    readFails: null as unknown,
    writeFails: null as unknown,
    storageFails: false,
    /** While set, a read waits for it. */
    hold: null as Promise<void> | null,
    /** While set, the phone's storage is slow to be read: it waits for it. */
    slowLoad: null as Promise<void> | null,
    /** How often the phone's storage was read. */
    loads: 0,
  };
  const calls: string[] = [];
  const io: DeviceIo = {
    read: async (uid) => {
      calls.push(`read ${uid}`);
      if (state.hold) await state.hold;
      if (state.readFails) throw state.readFails;
      return list.has(uid) ? list.get(uid) : null;
    },
    write: async (uid, entry: DeviceEntry) => {
      calls.push(`write ${uid}`);
      if (state.writeFails) throw state.writeFails;
      list.set(uid, entry);
    },
    load: async () => {
      state.loads += 1;
      if (state.slowLoad) await state.slowLoad;
      if (state.storageFails) throw new Error('storage');
      return state.kept;
    },
    save: async (text) => { if (state.storageFails) throw new Error('storage'); state.kept = text || null; },
    now: () => NOW,
  };
  return { io, list, calls, state };
}

const bat = { id: 'u_bat', name: 'Бат', role: 'member' };
const offline = () => new Error('Error: Client is offline.');
const denied = () => Object.assign(new Error('PERMISSION_DENIED: Permission denied'), { code: 'PERMISSION_DENIED' });

test('a phone the list does not have is written into it, and the answer is the role written', async () => {
  const p = phone();
  const d = listedDevice(p.io);
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
  assert.deepEqual(p.calls, ['read uid1', 'write uid1']);
  assert.deepEqual(p.list.get('uid1'), { role: 'player', userId: 'u_bat', name: 'Бат', at: NOW }, 'V1\'s entry, field for field');
  await turn();
  assert.equal(p.state.kept, '{"key":"uid1:u_bat:player","role":"player"}', 'and the phone keeps the answer');
});

test('an entry that stands is not written again; one raised by hand keeps its role', async () => {
  const raised = { role: 'scorer', userId: 'u_bat', name: 'Бат', at: 5 };
  const p = phone({ list: { uid1: raised } });
  const d = listedDevice(p.io);
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'scorer' }, 'the role the list has, not the one the member\'s own maps to');
  assert.deepEqual(p.calls, ['read uid1']);
  assert.equal(p.list.get('uid1'), raised);
  await turn();
  assert.equal(p.state.kept, keepText('uid1:u_bat:player', 'scorer'));
});

test('a good answer is given again with nothing asked while the app is open — and `again` asks all the same', async () => {
  const p = phone();
  const d = listedDevice(p.io);
  await d.ask('uid1', bat);
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
  assert.deepEqual(p.calls, ['read uid1', 'write uid1'], 'the second ask reached nothing');
  assert.deepEqual(await d.ask('uid1', bat, true), { state: 'ok', role: 'player' });
  assert.deepEqual(p.calls, ['read uid1', 'write uid1', 'read uid1'], 'asked again, and the entry stood');
});

test('two asks at once are one question', async () => {
  const p = phone();
  let open!: () => void;
  p.state.hold = new Promise<void>((resolve) => { open = resolve; });
  const d = listedDevice(p.io);
  const first = d.ask('uid1', bat);
  const second = d.ask('uid1', bat, true);
  assert.equal(first, second);
  open();
  assert.deepEqual(await second, { state: 'ok', role: 'player' });
  assert.deepEqual(p.calls, ['read uid1', 'write uid1']);
  // Once it is answered, an `again` is a question of its own.
  p.state.hold = null;
  await d.ask('uid1', bat, true);
  assert.deepEqual(p.calls, ['read uid1', 'write uid1', 'read uid1']);
});

test('two members asked about at once are two questions, and the first answered leaves the other out', async () => {
  const p = phone();
  const d = listedDevice(p.io);
  const od = { id: 'u_od', role: 'admin' };
  let openBat!: () => void;
  let openOd!: () => void;
  p.state.hold = new Promise<void>((resolve) => { openBat = resolve; });
  const first = d.ask('uid1', bat);
  p.state.hold = new Promise<void>((resolve) => { openOd = resolve; });
  const second = d.ask('uid3', od);
  assert.notEqual(first, second);
  openBat();
  assert.deepEqual(await first, { state: 'ok', role: 'player' });
  await turn();
  // The other's question is still out: asked for again, it is the same one.
  assert.equal(d.ask('uid3', od), second);
  openOd();
  assert.deepEqual(await second, { state: 'ok', role: 'admin' });
  assert.deepEqual(p.calls, ['read uid1', 'read uid3', 'write uid1', 'write uid3']);
});

test('another member on the phone, another identity, a role that changed: each is asked anew', async () => {
  const p = phone();
  const d = listedDevice(p.io);
  await d.ask('uid1', bat);
  // The same member, made a marshal since: the entry ranks lower than a scorer's and is written again.
  assert.deepEqual(await d.ask('uid1', { ...bat, role: 'marshal' }), { state: 'ok', role: 'scorer' });
  assert.deepEqual(p.list.get('uid1'), { role: 'scorer', userId: 'u_bat', name: 'Бат', at: NOW });
  // Another identity for the same member.
  assert.deepEqual(await d.ask('uid2', { ...bat, role: 'marshal' }), { state: 'ok', role: 'scorer' });
  // Another member: no name in their record is an empty one in the entry.
  assert.deepEqual(await d.ask('uid3', { id: 'u_od', role: 'admin' }), { state: 'ok', role: 'admin' });
  assert.deepEqual(p.list.get('uid3'), { role: 'admin', userId: 'u_od', name: '', at: NOW });
  assert.deepEqual(p.calls, ['read uid1', 'write uid1', 'read uid1', 'write uid1', 'read uid2', 'write uid2', 'read uid3', 'write uid3']);
  assert.equal(deviceKey('uid3', { id: 'u_od', role: 'admin' }), 'uid3:u_od:admin');
  assert.equal(deviceKey('uid1', bat), 'uid1:u_bat:player');
});

test('with no connection the answer the phone keeps answers — its own, and nobody else\'s', async () => {
  const p = phone({ kept: keepText('uid1:u_bat:player', 'scorer') });
  p.state.readFails = offline();
  const d = listedDevice(p.io);
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'scorer' });
  assert.deepEqual(await d.ask('uid2', bat), { state: 'unknown' }, 'another identity');
  assert.deepEqual(await d.ask('uid1', { ...bat, id: 'u_od' }), { state: 'unknown' }, 'another member');
  assert.deepEqual(await d.ask('uid1', { ...bat, role: 'admin' }), { state: 'unknown' }, 'a role that changed');
  assert.deepEqual(p.calls, ['read uid1', 'read uid2', 'read uid1', 'read uid1'], 'nothing was written, and no kept answer stops the asking');
  assert.equal(p.state.kept, keepText('uid1:u_bat:player', 'scorer'), 'and what was kept is kept');
  // The connection is back: the list is asked, and its answer is the one that counts.
  p.state.readFails = null;
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
});

test('a phone that keeps nothing, with no connection: unknown, and asked again the next time', async () => {
  const p = phone();
  p.state.readFails = offline();
  const d = listedDevice(p.io);
  assert.deepEqual(await d.ask('uid1', bat), { state: 'unknown' });
  assert.deepEqual(await d.ask('uid1', bat), { state: 'unknown' });
  assert.deepEqual(p.calls, ['read uid1', 'read uid1']);
  assert.equal(await d.known('uid1', bat), null);
});

test('an entry the database will not take is a refusal, and what was known is dropped', async () => {
  const p = phone({ kept: keepText('uid1:u_bat:player', 'player') });
  p.state.writeFails = denied();
  const d = listedDevice(p.io);
  assert.equal(await d.known('uid1', bat), 'player', 'known from an earlier day');
  assert.deepEqual(await d.ask('uid1', bat), { state: 'refused' });
  await turn();
  assert.equal(p.state.kept, null);
  assert.equal(await d.known('uid1', bat), null);
  assert.equal(p.list.has('uid1'), false);
  // A refused read is one too: the database says it in words.
  p.state.writeFails = null;
  p.state.readFails = new Error('Permission denied');
  assert.deepEqual(await d.ask('uid1', bat), { state: 'refused' });
  // And it is not kept against the phone: the next ask goes to the list again.
  p.state.readFails = null;
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
});

test('a write that was only not answered is no refusal: the kept answer stands, and nothing new is held', async () => {
  const p = phone({ kept: keepText('uid1:u_bat:player', 'player') });
  p.state.writeFails = new Error('timeout');
  const d = listedDevice(p.io);
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
  assert.deepEqual(p.calls, ['read uid1', 'write uid1', 'read uid1', 'write uid1'], 'an answer from the phone is not one from the list: it is asked each time');
  // With nothing kept the same failure is «unknown».
  const q = phone();
  q.state.writeFails = new Error('timeout');
  assert.deepEqual(await listedDevice(q.io).ask('uid1', bat), { state: 'unknown' });
});

test('what is known with nothing asked: this run\'s answer, else the phone\'s', async () => {
  const p = phone({ kept: keepText('uid1:u_bat:player', 'admin') });
  const d = listedDevice(p.io);
  assert.equal(await d.known('uid1', bat), 'admin');
  assert.equal(await d.known('uid2', bat), null);
  assert.deepEqual(p.calls, [], 'the list was not read');
  await d.ask('uid1', bat);
  // The list's answer is held even where the phone's storage fails.
  p.state.storageFails = true;
  assert.equal(await d.known('uid1', bat), 'player');
  assert.equal(await d.known('uid2', bat), null);
});

test('what this run holds, there and then: its own good answer, and not what the phone keeps', async () => {
  const p = phone({ kept: keepText('uid1:u_bat:player', 'scorer') });
  const d = listedDevice(p.io);
  assert.equal(d.held('uid1', bat), null, 'nothing asked yet: the phone\'s storage is not read for it');
  p.state.readFails = offline();
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'scorer' }, 'the kept answer, with no connection');
  assert.equal(d.held('uid1', bat), null, 'an answer the list did not give is not held');
  p.state.readFails = null;
  await d.ask('uid1', bat);
  assert.equal(d.held('uid1', bat), 'player');
  assert.equal(d.held('uid2', bat), null);
  assert.equal(d.held('uid1', { id: 'u_od' }), null);
  assert.equal(d.held('uid1', { ...bat, role: 'admin' }), null, 'a role that changed is another question');
  assert.equal(d.held(null, bat), null);
  assert.equal(d.held('uid1', null), null);
  d.forget('uid1', bat);
  assert.equal(d.held('uid1', bat), null, 'forgotten at once');
  assert.deepEqual(p.calls, ['read uid1', 'read uid1', 'write uid1'], 'and it asked nothing itself');
});

test('a refused stroke forgets the answer, here and on the phone', async () => {
  const p = phone();
  const d = listedDevice(p.io);
  await d.ask('uid1', bat);
  await turn();
  assert.equal(p.state.kept, keepText('uid1:u_bat:player', 'player'));
  d.forget('uid1', bat);
  await turn();
  assert.equal(p.state.kept, null);
  assert.equal(await d.known('uid1', bat), null);
  // The list took the entry away meanwhile: asked again, the phone is written into it again.
  p.list.delete('uid1');
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
  assert.deepEqual(p.calls, ['read uid1', 'write uid1', 'read uid1', 'write uid1']);
});

test('an answer forgotten and asked for anew at once is kept, however slow the phone\'s storage', async () => {
  const p = phone();
  const d = listedDevice(p.io);
  await d.ask('uid1', bat);
  await turn();
  let open!: () => void;
  p.state.slowLoad = new Promise<void>((resolve) => { open = resolve; });
  // The dropping reads the storage first, and that read is still out when the list answers the new ask.
  d.forget('uid1', bat);
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
  assert.deepEqual(p.calls, ['read uid1', 'write uid1', 'read uid1'], 'asked anew: the entry stood');
  p.state.slowLoad = null;
  open();
  await turn();
  await turn();
  assert.equal(p.state.kept, keepText('uid1:u_bat:player', 'player'), 'the dropping did not land on the new answer');
  assert.equal(await d.known('uid1', bat), 'player');
});

test('forgetting one member\'s answer leaves another\'s of this run', async () => {
  const p = phone();
  const d = listedDevice(p.io);
  await d.ask('uid1', bat);
  await turn();
  d.forget('uid1', { id: 'u_od' });
  d.forget('uid2', bat);
  await turn();
  assert.equal(p.state.kept, keepText('uid1:u_bat:player', 'player'), 'the phone keeps what is not theirs to forget');
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
  assert.deepEqual(p.calls, ['read uid1', 'write uid1'], 'still held');
});

test('storage that fails changes no answer', async () => {
  const p = phone();
  p.state.storageFails = true;
  const d = listedDevice(p.io);
  assert.deepEqual(await d.ask('uid1', bat), { state: 'ok', role: 'player' });
  await turn();
  const q = phone();
  q.state.storageFails = true;
  q.state.readFails = offline();
  const e = listedDevice(q.io);
  assert.deepEqual(await e.ask('uid1', bat), { state: 'unknown' });
  assert.equal(await e.known('uid1', bat), null);
  e.forget('uid1', bat);
  await turn();
});

test('nobody is asked about: no identity, no member, a member with no id', async () => {
  const p = phone({ kept: keepText('uid1:u_bat:player', 'player') });
  const d = listedDevice(p.io);
  const nobodies: [string | null | undefined, { id: string; role?: string } | null | undefined][] = [
    [null, bat], [undefined, bat], ['', bat], ['uid1', null], ['uid1', undefined], ['uid1', { id: '' }],
    ['uid1', { id: 7 as unknown as string }],
  ];
  for (const [uid, member] of nobodies) {
    assert.deepEqual(await d.ask(uid, member), { state: 'unknown' });
    assert.deepEqual(await d.ask(uid, member, true), { state: 'unknown' });
    assert.equal(await d.known(uid, member), null);
    d.forget(uid, member);
  }
  await turn();
  assert.deepEqual(p.calls, []);
  assert.equal(p.state.loads, 0, 'nor is the phone\'s storage read for them');
  assert.equal(p.state.kept, keepText('uid1:u_bat:player', 'player'), 'and nothing was forgotten for them');
});

test('what the phone keeps is read as an answer only where it is one', () => {
  const key = 'uid1:u_bat:player';
  assert.equal(keepText(key, 'scorer'), '{"key":"uid1:u_bat:player","role":"scorer"}');
  assert.equal(keptRole(keepText(key, 'scorer'), key), 'scorer');
  assert.equal(keptRole(keepText(key, 'admin'), key), 'admin');
  assert.equal(keptRole(keepText(key, 'player'), key), 'player');
  assert.equal(keptRole(keepText(key, 'player'), 'uid1:u_bat:scorer'), null, 'another key\'s');
  for (const text of [null, undefined, '', 'player', '{', 'null', '7', '"uid1:u_bat:player"', '[]', '{}',
    '{"key":"uid1:u_bat:player"}', '{"key":"uid1:u_bat:player","role":"owner"}', '{"key":"uid1:u_bat:player","role":"toString"}',
    '{"key":"uid1:u_bat:player","role":2}', '{"key":"uid1:u_bat:player","role":["player"]}', '{"role":"player"}']) {
    assert.equal(keptRole(text, key), null, String(text));
  }
});
