// The day's pins as the database keeps them (coursePins/{course}/{day};
// src/model/pins.ts says what they are), and the phone's position.
//
// setPin and removePin WRITE: the node is the one the real map reads each
// time it opens, so a pin stored for today moves the flag for every player
// who opens the map after it. Never read or change the real node from a dev
// container: try the page with a stand-in for this module.
//
// With no connection the database neither answers nor fails: both wait for
// it, and a write that waits is stored when the connection is back while
// the console stays open. The browser asks before it closes over one.
import { get, ref, remove, set } from 'firebase/database';
import { db } from './firebase';

const at = (course: string, day: string, hole?: number) => `coursePins/${course}/${day}${hole === undefined ? '' : `/${hole}`}`;

/** A day's pins as the database has them now; null where none are kept. */
export async function readPins(course: string, day: string): Promise<unknown> {
  return (await get(ref(db, at(course, day)))).val();
}

let waiting = 0;
const askFirst = (e: BeforeUnloadEvent) => { e.preventDefault(); };
async function held<T>(work: () => Promise<T>): Promise<T> {
  waiting += 1;
  if (waiting === 1) window.addEventListener('beforeunload', askFirst);
  try { return await work(); } finally {
    waiting -= 1;
    if (waiting === 0) window.removeEventListener('beforeunload', askFirst);
  }
}

/** Store one hole's pin for a day, over whatever stood there. */
export const setPin = (course: string, day: string, hole: number, record: Record<string, number | string>) =>
  held(() => set(ref(db, at(course, day, hole)), record));

/** Take one hole's pin of a day away: the map draws its flag at the green's centre again. */
export const removePin = (course: string, day: string, hole: number) => held(() => remove(ref(db, at(course, day, hole))));

/** One position of the phone. */
export type Position = { lat: number; lon: number; acc: number | null; stamp: number };
export const canLocate = () => typeof navigator !== 'undefined' && 'geolocation' in navigator;
/** The most exact position the phone gives, and never a kept one. */
const MOST_EXACT: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 };
const taken = (p: GeolocationPosition): Position => ({
  lat: p.coords.latitude, lon: p.coords.longitude,
  acc: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null, stamp: p.timestamp,
});

/** Each position as the phone gives it, until the returned function is called. `failed` hears why it gives none (1: not allowed). */
export function watchPosition(got: (p: Position) => void, failed: (code: number) => void): () => void {
  if (!canLocate()) { failed(0); return () => {}; }
  const id = navigator.geolocation.watchPosition(p => got(taken(p)), e => failed(e.code), MOST_EXACT);
  return () => navigator.geolocation.clearWatch(id);
}

/** Ask for one more position now: a phone that stands still may say nothing new by itself. */
export function askPosition(got: (p: Position) => void): void {
  if (canLocate()) navigator.geolocation.getCurrentPosition(p => got(taken(p)), () => {}, MOST_EXACT);
}
