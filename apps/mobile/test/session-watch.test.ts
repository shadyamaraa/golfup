import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionMember } from '@ubgolf/core/member-session';
import { PRIVATE_AGAIN_MS, READ_AGAIN_MS, privateHalf, watchSession, type Member, type Session } from '../src/data/session-watch.ts';

const ME = 'u_1700000000000_me';
const BAT = 'u_1700000000001_bat';

const member = (over: Record<string, unknown> = {}, id = ME) =>
  sessionMember({ username: 'temuulen', firstName: 'Тэмүүлэн', lastName: 'Бат', role: 'user', status: 'active', communities: ['men'], ...over }, { phone: '99119007' }, id) as Member;

type User = { uid: string };
const turn = () => new Promise(resolve => setImmediate(resolve));

/**
 * Everything a session does its work through, standing in. An identity is
 * said from outside (`say`); each reading of a member waits until the test
 * answers it (`answer`, `fail`), so that the order of things is the test's.
 */
function phone(ids: Record<string, string | null> = { me: ME, bat: BAT }) {
  let identity: ((user: User | null) => void) | null = null;
  const readings: { id: string; resolve: (m: Member | null) => void; reject: (e: unknown) => void }[] = [];
  const timers: { work: () => void; ms: number; cancelled: boolean }[] = [];
  const told: Session[] = [];
  const seen = { signOuts: 0, warned: 0, watching: false, asked: [] as string[], linked: 0, failSignOut: false, failLink: false, tellThrows: false };
  const io = {
    onIdentity: (cb: (user: User | null) => void) => { identity = cb; seen.watching = true; return () => { seen.watching = false; }; },
    memberIdOf: async (user: User | null) => {
      seen.linked += 1;
      if (seen.failLink) throw new Error('not known');
      return user ? ids[user.uid] ?? null : null;
    },
    loadMember: (id: string) => new Promise<Member | null>((resolve, reject) => { seen.asked.push(id); readings.push({ id, resolve, reject }); }),
    signOut: async () => { seen.signOuts += 1; if (seen.failSignOut) throw new Error('not signed out'); },
    later: (work: () => void, ms: number) => { const timer = { work, ms, cancelled: false }; timers.push(timer); return timer; },
    cancel: (timer: unknown) => { if (timer) (timer as { cancelled: boolean }).cancelled = true; },
    warn: () => { seen.warned += 1; },
  };
  const watching = watchSession<User>(io, (session) => { told.push(session); if (seen.tellThrows) throw new Error('a screen threw'); });
  return {
    watching, told, seen, timers, readings,
    say: async (user: User | null) => { identity?.(user); await turn(); },
    /** The phone says who it is, and the test goes on before anything has come of it. */
    sayNow: (user: User | null) => { identity?.(user); },
    answer: async (m: Member | null, at = readings.length - 1) => { readings[at].resolve(m); await turn(); },
    fail: async (e: unknown = new Error('no network'), at = readings.length - 1) => { readings[at].reject(e); await turn(); },
    last: () => told[told.length - 1],
  };
}

const U: User = { uid: 'me' };
const V: User = { uid: 'bat' };

/** A phone signed in as `m`, with the first reading answered. */
async function signedIn(m: Member = member()) {
  const p = phone();
  await p.say(U);
  await p.answer(m);
  assert.deepEqual(p.last(), { state: 'signed-in', member: m });
  return p;
}

// ---- Who is signed in ----

test('no identity on the phone: signed out, with nothing read and nobody to sign out', async () => {
  const p = phone();
  assert.deepEqual([p.told, p.seen.watching], [[], true]);
  await p.say(null);
  assert.deepEqual(p.told, [{ state: 'signed-out', member: null }]);
  assert.deepEqual([p.seen.asked, p.seen.signOuts, p.timers.length], [[], 0, 0]);
});

test('an identity whose member is read: signed in as that member', async () => {
  const p = phone();
  await p.say(U);
  assert.deepEqual([p.told, p.seen.asked], [[], [ME]], 'nothing is said before the member is read');
  const m = member();
  await p.answer(m);
  assert.equal(p.told.length, 1);
  assert.equal(p.last().member, m);
  assert.equal(p.last().state, 'signed-in');
  assert.equal(p.seen.signOuts, 0);
});

test('a member on hold, a member who is gone and an identity that names no member are not let in, and the identity does not stay', async () => {
  for (const [who, answer] of [['hold', member({ status: 'hold' })], ['gone', null]] as const) {
    const p = phone();
    await p.say(U);
    await p.answer(answer);
    assert.deepEqual([p.told, p.seen.signOuts], [[{ state: 'signed-out', member: null }], 1], who);
  }
  const p = phone({ me: null });
  await p.say(U);
  assert.deepEqual([p.told, p.seen.signOuts, p.seen.asked], [[{ state: 'signed-out', member: null }], 1, []]);
});

test('only the word «hold» keeps a member out, as in V1: any other word, or none, lets them in', async () => {
  for (const status of ['', 'active', 'Hold', ' hold ', 'pending']) {
    const p = phone();
    await p.say(U);
    const m = member({ status });
    assert.equal(m.status, status);
    await p.answer(m);
    assert.deepEqual([p.last(), p.seen.signOuts], [{ state: 'signed-in', member: m }, 0], status);
  }
});

test('a sign-out that fails is nothing a reading fails by', async () => {
  // At the first reading: «signed out» is said once, with no warning and no wait to read again.
  const p = phone();
  p.seen.failSignOut = true;
  await p.say(U);
  await p.answer(member({ status: 'hold' }));
  assert.deepEqual([p.told, p.seen.signOuts, p.seen.warned, p.timers.length], [[{ state: 'signed-out', member: null }], 1, 0, 0]);
  // At a reading that was asked for: it still answers that the member was signed out.
  const q = await signedIn();
  q.seen.failSignOut = true;
  const asked = q.watching.refresh();
  await turn();
  await q.answer(null);
  assert.equal(await asked, 'signed-out');
  assert.deepEqual([q.last(), q.seen.signOuts, q.seen.warned], [{ state: 'signed-out', member: null }, 1, 0]);
});

test('nobody on the phone, and even that cannot be told: signed out, and nothing is read again for nobody', async () => {
  const p = phone();
  p.seen.failLink = true;
  await p.say(null);
  assert.deepEqual([p.told, p.seen.warned, p.timers.length, p.seen.signOuts], [[{ state: 'signed-out', member: null }], 1, 0, 0]);
});

test('a reading that fails: signed out for now, the identity kept, and read again until it can be', async () => {
  const p = phone();
  await p.say(U);
  await p.fail();
  assert.deepEqual(p.told, [{ state: 'signed-out', member: null }]);
  assert.deepEqual([p.seen.signOuts, p.seen.warned, p.timers.map(t => t.ms)], [0, 1, [READ_AGAIN_MS]]);
  // The time comes, and it fails once more: another wait.
  p.timers[0].work();
  await turn();
  await p.fail();
  assert.deepEqual([p.seen.asked, p.timers.map(t => t.ms), p.seen.signOuts], [[ME, ME], [READ_AGAIN_MS, READ_AGAIN_MS], 0]);
  // Then it is read.
  p.timers[1].work();
  await turn();
  const m = member();
  await p.answer(m);
  assert.deepEqual(p.last(), { state: 'signed-in', member: m });
  assert.equal(p.seen.signOuts, 0);
});

test('another identity takes over while the first is read: the first reading says nothing, whenever it comes', async () => {
  const p = phone();
  await p.say(U);
  await p.say(V);
  assert.deepEqual(p.seen.asked, [ME, BAT]);
  const bat = member({ username: 'bat' }, BAT);
  await p.answer(bat, 1);
  assert.deepEqual(p.told, [{ state: 'signed-in', member: bat }]);
  // The first one's answer comes late — a member on hold, even: nobody is signed out for it.
  await p.answer(member({ status: 'hold' }), 0);
  assert.deepEqual([p.told.length, p.seen.signOuts], [1, 0]);
  // … and a late failure waits for nothing.
  const q = phone();
  await q.say(U);
  await q.say(V);
  await q.fail(new Error('late'), 0);
  assert.deepEqual([q.told, q.timers.length, q.seen.warned], [[], 0, 0]);
});

test('a wait to read again is dropped when the identity changes', async () => {
  const p = phone();
  await p.say(U);
  await p.fail();
  assert.equal(p.timers[0].cancelled, false);
  await p.say(null);
  assert.equal(p.timers[0].cancelled, true);
  assert.deepEqual(p.last(), { state: 'signed-out', member: null });
});

test('stopped: the watching ends, a wait is dropped, and a reading that comes afterwards says nothing', async () => {
  const p = phone();
  await p.say(U);
  p.watching.stop();
  assert.equal(p.seen.watching, false);
  await p.answer(member());
  assert.deepEqual([p.told, p.seen.signOuts], [[], 0]);
  const q = phone();
  await q.say(U);
  await q.fail();
  q.watching.stop();
  assert.equal(q.timers[0].cancelled, true);
  assert.equal(await q.watching.refresh(), 'unread');
  // … nor does a reading that fails afterwards, and nothing waits to be read again.
  const r = phone();
  await r.say(U);
  r.watching.stop();
  await r.fail();
  assert.deepEqual([r.told, r.timers.length, r.seen.warned], [[], 0, 0]);
  // A member who was let in: asked for again after the stop, nothing is read.
  const s = await signedIn();
  s.watching.stop();
  const linked = s.seen.linked;
  const after = s.watching.refresh();
  await turn();
  assert.deepEqual([s.seen.linked, s.seen.asked], [linked, [ME]]);
  assert.equal(await after, 'unread');
  // … and stopped while it reads, it says nothing of the member it read.
  const w = await signedIn();
  const under = w.watching.refresh();
  await turn();
  w.watching.stop();
  await w.answer(member({ firstName: 'Тэмка' }));
  assert.equal(await under, 'unread');
  assert.equal(w.told.length, 1);
});

// ---- Read again ----

test('refresh: read as it was, the screens keep the member they have', async () => {
  const first = member();
  const p = await signedIn(first);
  const asked = p.watching.refresh();
  await turn();
  assert.deepEqual(p.seen.asked, [ME, ME]);
  await p.answer(member());   // another object, the same in every place
  assert.equal(await asked, 'same');
  assert.equal(p.told.length, 1);
  assert.equal(p.last().member, first);
});

test('refresh: read otherwise, every screen is handed the member as they read now', async () => {
  const p = await signedIn();
  const asked = p.watching.refresh();
  await turn();
  const now = member({ firstName: 'Тэмка', communities: ['men', 'seniors'] });
  await p.answer(now);
  assert.equal(await asked, 'changed');
  assert.deepEqual([p.told.length, p.last()], [2, { state: 'signed-in', member: now }]);
  // … and that one is the member held from then on.
  const again = p.watching.refresh();
  await turn();
  await p.answer(member({ firstName: 'Тэмка', communities: ['men', 'seniors'] }));
  assert.equal(await again, 'same');
  assert.equal(p.last().member, now);
});

test('refresh: a member put on hold meanwhile, or gone, is signed out', async () => {
  for (const [who, answer] of [['hold', member({ status: 'hold' })], ['gone', null]] as const) {
    const p = await signedIn();
    const asked = p.watching.refresh();
    await turn();
    await p.answer(answer);
    assert.equal(await asked, 'signed-out', who);
    assert.deepEqual([p.last(), p.seen.signOuts], [{ state: 'signed-out', member: null }, 1], who);
    // Nobody is let in now: there is nobody to read again.
    assert.equal(await p.watching.refresh(), 'unread', who);
  }
});

test('refresh: a reading that fails leaves the screens the member they have, and is not tried again by itself', async () => {
  const first = member();
  const p = await signedIn(first);
  const asked = p.watching.refresh();
  await turn();
  await p.fail();
  assert.equal(await asked, 'unread');
  assert.deepEqual([p.told.length, p.last().member === first, p.seen.signOuts, p.timers.length, p.seen.warned], [1, true, 0, 0, 1]);
});

test('refresh: with nobody let in there is nobody to read again', async () => {
  const p = phone();
  assert.equal(await p.watching.refresh(), 'unread', 'before the phone has said who it is');
  await p.say(null);
  assert.equal(await p.watching.refresh(), 'unread', 'signed out');
  await p.say(U);
  assert.equal(await p.watching.refresh(), 'unread', 'while the first reading is under way');
  assert.deepEqual(p.seen.asked, [ME]);
  // The phone has just said that nobody is signed in, and the screens have not been told yet: nobody to read again.
  const q = await signedIn();
  const linked = q.seen.linked;
  q.sayNow(null);
  assert.equal(await q.watching.refresh(), 'unread', 'between the phone\'s word and the screens\'');
  await turn();
  assert.deepEqual([q.seen.linked, q.last(), q.seen.signOuts], [linked + 1, { state: 'signed-out', member: null }, 0]);
});

test('refresh: an identity that names no member any more is signed out, and no record is asked for', async () => {
  const ids: Record<string, string | null> = { me: ME };
  const p = phone(ids);
  await p.say(U);
  await p.answer(member());
  ids.me = null;
  const asked = p.watching.refresh();
  await turn();
  assert.deepEqual(p.seen.asked, [ME]);
  assert.equal(await asked, 'signed-out');
  assert.deepEqual([p.seen.signOuts, p.last()], [1, { state: 'signed-out', member: null }]);
});

test('refresh never rejects: a screen that throws when it is told is a reading that failed', async () => {
  const p = await signedIn();
  p.seen.tellThrows = true;
  const asked = p.watching.refresh();
  await turn();
  await p.answer(member({ firstName: 'Тэмка' }));
  assert.equal(await asked, 'unread');
  assert.equal(p.seen.warned, 1);
});

test('refresh: asked again while a reading is under way, it answers with that reading', async () => {
  const p = await signedIn();
  const one = p.watching.refresh();
  const two = p.watching.refresh();
  assert.equal(one, two);
  await turn();
  assert.deepEqual(p.seen.asked, [ME, ME]);
  await p.answer(member({ firstName: 'Тэмка' }));
  assert.deepEqual([await one, await two], ['changed', 'changed']);
  // Once it has answered, the next asking reads anew.
  const three = p.watching.refresh();
  assert.notEqual(three, one);
  await turn();
  await p.answer(member({ firstName: 'Тэмка' }));
  assert.equal(await three, 'same');
  assert.deepEqual(p.seen.asked, [ME, ME, ME]);
});

test('refresh: signed out, or signed in as another, while it reads — it says nothing of the member it read', async () => {
  const p = await signedIn();
  const asked = p.watching.refresh();
  await turn();
  await p.say(V);
  await p.answer(member({ status: 'hold' }), 1);
  assert.equal(await asked, 'unread');
  assert.equal(p.seen.signOuts, 0);
  const bat = member({ username: 'bat' }, BAT);
  await p.answer(bat, 2);
  assert.deepEqual(p.last(), { state: 'signed-in', member: bat });
});

// ---- The private half ----

test('privateHalf: what is read, or nothing; refused, it is asked for once more a moment later', async () => {
  const refusal = Object.assign(new Error('Permission denied'), { code: 'PERMISSION_DENIED' });
  /** Answers in turn, and what was waited between them. */
  const asking = (answers: unknown[]) => {
    const waits: number[] = [];
    let asked = 0;
    const read = async () => {
      const a = answers[asked];
      asked += 1;
      if (a instanceof Error) throw a;
      return a;
    };
    return { read, wait: async (ms: number) => { waits.push(ms); }, seen: () => ({ asked, waits }) };
  };
  const half = { phone: '99119007' };
  let a = asking([half]);
  assert.equal(await privateHalf(a.read, a.wait), half);
  assert.deepEqual(a.seen(), { asked: 1, waits: [] });
  a = asking([null]);
  assert.equal(await privateHalf(a.read, a.wait), null);
  assert.deepEqual(a.seen(), { asked: 1, waits: [] });
  // Refused once: asked again after the wait, and read.
  a = asking([refusal, half]);
  assert.equal(await privateHalf(a.read, a.wait), half);
  assert.deepEqual(a.seen(), { asked: 2, waits: [PRIVATE_AGAIN_MS] });
  // Refused twice: nothing, and it is not asked for a third time.
  a = asking([refusal, refusal, half]);
  assert.equal(await privateHalf(a.read, a.wait), null);
  assert.deepEqual(a.seen(), { asked: 2, waits: [PRIVATE_AGAIN_MS] });
  // The refusal told by its message alone, as the database's client words it.
  a = asking([new Error('permission_denied at /userPrivate/x: Client doesn\'t have permission to access the desired data.'), half]);
  assert.equal(await privateHalf(a.read, a.wait), half);
  assert.deepEqual(a.seen(), { asked: 2, waits: [PRIVATE_AGAIN_MS] });
  // … in whichever of its words: «permission», where it does not say «denied».
  a = asking([new Error('Client doesn\'t have permission to access the desired data.'), half]);
  assert.equal(await privateHalf(a.read, a.wait), half);
  // Or told by its name alone — and a name that is no word names nothing.
  a = asking([Object.assign(new Error('refused'), { code: 'PERMISSION_DENIED' }), half]);
  assert.equal(await privateHalf(a.read, a.wait), half);
  assert.deepEqual(a.seen(), { asked: 2, waits: [PRIVATE_AGAIN_MS] });
  a = asking([Object.assign(new Error('refused'), { code: ['PERMISSION_DENIED'] }), half]);
  assert.equal(await privateHalf(a.read, a.wait), null);
  assert.deepEqual(a.seen(), { asked: 1, waits: [] });
  // The second asking waits for the moment to pass.
  let release: () => void = () => {};
  let asks = 0;
  const waited = privateHalf(async () => { asks += 1; if (asks === 1) throw refusal; return half; }, () => new Promise<void>((resolve) => { release = resolve; }));
  await turn();
  assert.equal(asks, 1);
  release();
  assert.equal(await waited, half);
  assert.equal(asks, 2);
  // The waits, each by its number: half a second for the private half, five seconds for the member.
  assert.deepEqual([PRIVATE_AGAIN_MS, READ_AGAIN_MS], [500, 5000]);
  // Any other failure — no network — is not a refusal: nothing, at once.
  for (const failure of [new Error('Client is offline'), new Error('timeout'), Object.assign(new Error('x'), { code: 'NETWORK_ERROR' })]) {
    a = asking([failure, half]);
    assert.equal(await privateHalf(a.read, a.wait), null, failure.message);
    assert.deepEqual(a.seen(), { asked: 1, waits: [] }, failure.message);
  }
  // What was thrown need not be an error, nor say anything of itself.
  const cannot = Object.create(null);
  const refuses = { get code(): string { throw new Error('no word'); } };
  for (const odd of [undefined, null, 'permission', 7, {}, cannot, refuses, { code: 7, message: ['permission'] }]) {
    let asked = 0;
    const got = await privateHalf(async () => { asked += 1; throw odd; }, async () => {});
    assert.deepEqual([got, asked], [null, 1], String(typeof odd));
  }
});
