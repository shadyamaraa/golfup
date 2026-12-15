// A database kept in this process, for a test that runs V1's own store
// (src/store.js) as it is: everything that file asks of 'firebase/app',
// 'firebase/database' and 'firebase/auth', answered from a tree in memory.
// It opens no connection and knows no project. A test that loads it in the
// place of the three packages (scripts/stand-in-firebase-hooks.mjs) can
// start V1's store and let V1's pages write, and nothing leaves the process.
//
// It keeps what the database keeps and hands back what the SDK hands back,
// as far as V1's lines can tell the two apart:
//   - a place set to null, or to a record with nothing in it, is gone, and
//     so is a parent left with nothing under it;
//   - a list is kept by place, and a record whose keys are all whole
//     numbers, more than half of them filled, is handed back as a list (the
//     SDK's ChildrenNode.val) — so the first holes of a match come back as a
//     list with nothing at 0, as they do to V1;
//   - keys come back in the database's order: whole numbers by size, then
//     words by their letters;
//   - a write tells whoever listens at once, before its promise settles —
//     at the place written, above it and below it, wherever what a listener
//     reads has changed;
//   - a value with `undefined` in it, a number that is none, a key the
//     database does not take, and an update of a place together with a place
//     under it all throw, as they do in the SDK.
//
// What it does not have is rules: every write is taken — unless a test says
// which to refuse (standIn.refuse), or has the writes wait to be taken, the
// way they wait for a network (standIn.hold, standIn.release).

/** What a test checks before it starts V1's store: that this is what answers. */
export const STAND_IN = true;

const DEVICE = 'stand-in-device';

let tree = {};
let listeners = [];
let written = [];
let pushed = 0;
let refusing = () => false;
let waiting = null;

const parts = (path) => String(path ?? '').split('/').filter(Boolean);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** A copy that keeps a list's empty places empty, as the SDK's lists have them (JSON would fill them with null). */
function copy(v) {
  if (v === null || typeof v !== 'object') return v;
  const out = Array.isArray(v) ? [] : {};
  for (const key of Object.keys(v)) out[key] = copy(v[key]);
  return out;
}

// ---- What the database keeps ----

const KEY = /^[^.$#[\]/\u0000-\u001F\u007F]+$/;

/** A value as the database keeps it; undefined for one it keeps nothing of. */
function kept(value, op, where = '') {
  if (value === null) return undefined;
  if (value === undefined) throw new Error(`${op} failed: value argument contains undefined${where ? ` in property '${where}'` : ''}`);
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`${op} failed: value argument contains ${value}${where ? ` in property '${where}'` : ''}`);
    return value;
  }
  if (typeof value !== 'object') throw new Error(`${op} failed: value argument contains a ${typeof value}${where ? ` in property '${where}'` : ''}`);
  const out = {};
  for (const [key, child] of Object.entries(value)) {
    if (!KEY.test(key)) throw new Error(`${op} failed: value argument contains an invalid key (${key})${where ? ` in property '${where}'` : ''}`);
    const node = kept(child, op, where ? `${where}.${key}` : key);
    if (node !== undefined) out[key] = node;
  }
  return Object.keys(out).length ? out : undefined;
}

function nodeAt(path) {
  let node = tree;
  for (const key of path) {
    if (node === null || typeof node !== 'object' || !own(node, key)) return undefined;
    node = node[key];
  }
  return node;
}

/** Put `node` at a place — or, undefined, take the place away, and every parent that is left with nothing. */
function put(path, node) {
  if (!path.length) { tree = node && typeof node === 'object' ? node : {}; return; }
  const trail = [tree];
  for (const key of path.slice(0, -1)) {
    let at = trail[trail.length - 1];
    if (!own(at, key) || typeof at[key] !== 'object') {
      if (node === undefined) return;
      at[key] = {};
    }
    trail.push(at[key]);
  }
  const last = path[path.length - 1];
  if (node !== undefined) { trail[trail.length - 1][last] = node; return; }
  delete trail[trail.length - 1][last];
  for (let i = trail.length - 1; i > 0 && !Object.keys(trail[i]).length; i--) delete trail[i - 1][path[i - 1]];
}

// ---- What the SDK hands back ----

const WHOLE = /^(0|[1-9]\d*)$/;
const asNumber = (key) => (/^-?(0|[1-9]\d*)$/.test(key) && Math.abs(Number(key)) <= 2147483647 ? Number(key) : null);

/** The database's order of keys: whole numbers by size, then words by their letters. */
function byName(a, b) {
  const x = asNumber(a);
  const y = asNumber(b);
  if (x !== null) return y !== null ? (x - y || a.length - b.length) : -1;
  if (y !== null) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** A place's value as a snapshot's val() gives it: null for nothing, a list where the SDK makes one. */
function handed(node) {
  if (node === undefined) return null;
  if (typeof node !== 'object') return node;
  const keys = Object.keys(node).sort(byName);
  const out = {};
  let most = 0;
  let whole = true;
  for (const key of keys) {
    out[key] = handed(node[key]);
    if (whole && WHOLE.test(key)) most = Math.max(most, Number(key));
    else whole = false;
  }
  if (whole && most < 2 * keys.length) {
    const list = [];
    for (const key of keys) list[key] = out[key];
    return list;
  }
  return out;
}

function snapshot(reference) {
  let node = nodeAt(reference.parts);
  if (reference.last && node && typeof node === 'object') {
    node = Object.fromEntries(Object.keys(node).sort(byName).slice(-reference.last).map(key => [key, node[key]]));
  }
  const value = handed(node);
  return { key: reference.key, exists: () => value !== null, val: () => copy(value) };
}

// ---- Listening ----

const seen = (reference) => JSON.stringify(snapshot(reference).val());

function tell() {
  for (const listener of [...listeners]) {
    if (!listener.told || !listeners.includes(listener)) continue;
    const now = seen(listener.reference);
    if (now === listener.last) continue;
    listener.last = now;
    listener.callback(snapshot(listener.reference));
  }
}

// ---- Writing ----

function refused(path) {
  return Object.assign(new Error(`PERMISSION_DENIED: Permission denied (${path})`), { code: 'PERMISSION_DENIED' });
}

/** A write's promise: settled at once, or — while the writes wait — when they are let go. */
function answer(failure) {
  const settle = (resolve, reject) => (failure ? reject(failure) : resolve());
  if (waiting) return new Promise((resolve, reject) => waiting.push(() => settle(resolve, reject)));
  return new Promise(settle);
}

/** One write: `places` are [path, value] pairs that go in together. */
function write(op, at, value, places) {
  const nodes = places.map(([path, v]) => [path, kept(v, op)]);
  const path = at.join('/');
  if (places.some(([p]) => refusing({ op, path: p.join('/') }))) return answer(refused(path));
  for (const [p, node] of nodes) put(p, node);
  written.push({ op, path, value: copy(value ?? null) });
  tell();
  return answer(null);
}

// ---- 'firebase/app' ----

export function initializeApp() {
  return { STAND_IN: true, name: '[STAND-IN]' };
}

// ---- 'firebase/database' ----

export function getDatabase() {
  return { STAND_IN: true };
}

export function ref(db, path = '') {
  if (!db?.STAND_IN) throw new Error('a place was asked of something that is not the stand-in database');
  const list = parts(path);
  return { STAND_IN: true, parts: list, path: list.join('/'), key: list.length ? list[list.length - 1] : null };
}

export function get(reference) {
  return Promise.resolve(snapshot(reference));
}

export function set(reference, value) {
  return write('set', reference.parts, value, [[reference.parts, value]]);
}

export function remove(reference) {
  return write('remove', reference.parts, null, [[reference.parts, null]]);
}

export function update(reference, values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('update failed: values argument must be an object containing the children to replace');
  const places = Object.entries(values).map(([key, value]) => {
    const under = parts(key);
    if (!under.length || !under.every(k => KEY.test(k))) throw new Error(`update failed: values argument contains an invalid key (${key})`);
    return [[...reference.parts, ...under], value];
  });
  for (const [a] of places) {
    for (const [b] of places) {
      if (a !== b && a.length < b.length && a.every((k, i) => b[i] === k)) {
        throw new Error(`update failed: values argument contains a path /${a.join('/')} that is ancestor of another path /${b.join('/')}`);
      }
    }
  }
  return write('update', reference.parts, values, places);
}

export function push(reference, value) {
  pushed += 1;
  const key = `-StandIn${String(pushed).padStart(12, '0')}`;
  const child = ref({ STAND_IN: true }, [...reference.parts, key].join('/'));
  const done = value === undefined ? Promise.resolve() : write('push', child.parts, value, [[child.parts, value]]);
  const made = done.then(() => child);
  return { ...child, then: made.then.bind(made), catch: made.catch.bind(made) };
}

export function onValue(reference, callback) {
  const listener = { reference, callback, told: false, last: null };
  listeners.push(listener);
  queueMicrotask(() => {
    if (!listeners.includes(listener)) return;
    listener.told = true;
    listener.last = seen(reference);
    callback(snapshot(reference));
  });
  return () => { listeners = listeners.filter(l => l !== listener); };
}

export function limitToLast(n) {
  return { last: n };
}

export function query(reference, ...limits) {
  return { ...reference, ...Object.assign({}, ...limits) };
}

export async function runTransaction(reference, change) {
  const next = change(snapshot(reference).val());
  if (next === undefined) return { committed: false, snapshot: snapshot(reference) };
  await set(reference, next);
  return { committed: true, snapshot: snapshot(reference) };
}

// ---- 'firebase/auth' ----

// One device, signed in from the start as nobody in particular: what V1's
// store asks an identity for is only a key to list the device under.
const auth = { STAND_IN: true, currentUser: { uid: DEVICE, isAnonymous: true }, authStateReady: () => Promise.resolve() };

export function getAuth() {
  return auth;
}

export function onAuthStateChanged(_auth, callback) {
  let on = true;
  queueMicrotask(() => { if (on) callback(auth.currentUser); });
  return () => { on = false; };
}

export const signInAnonymously = async () => ({ user: auth.currentUser });
export const signInWithCustomToken = async () => ({ user: auth.currentUser });
export const signOut = async () => {};

// ---- For the test ----

export const standIn = {
  /** The key the one device of this database is listed under. */
  device: DEVICE,

  /** Start over from `data`: nothing written, nobody listening, nothing refused, nothing waiting. */
  reset(data = {}) {
    tree = kept(JSON.parse(JSON.stringify(data)), 'reset') || {};
    listeners = [];
    written = [];
    pushed = 0;
    refusing = () => false;
    waiting = null;
  },

  /** What a place holds, as a snapshot's val() would give it. */
  read(path = '') {
    return snapshot(ref({ STAND_IN: true }, path)).val();
  },

  /** A write from the test's own hand, taken whatever is refused or waiting. */
  write(path, value) {
    put(parts(path), kept(value, 'write'));
    tell();
  },

  /** The writes made since the start, in order: { op, path, value }. */
  writes: () => copy(written),

  /** How many are listening. */
  listening: () => listeners.length,

  /** Refuse the writes `test({ op, path })` picks, as rules would: nothing is kept and the promise is rejected. */
  refuse(test) { refusing = test; },

  /** From now on a write is kept and told at once, but its promise waits — as it does for a network. */
  hold() { waiting = waiting || []; },

  /** Let the writes that wait be answered, in the order they were made. */
  release() {
    const due = waiting || [];
    waiting = null;
    for (const settle of due) settle();
  },
};
