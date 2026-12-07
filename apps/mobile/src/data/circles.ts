// The circles a game can be shown to: the built-in ones every install knows
// and the ones an admin added under circles/. Read once per app start.
import { get, ref } from 'firebase/database';
import { BUILTIN_COMMUNITIES, communityOptions } from '@ubgolf/core/game-list';
import { db } from './firebase';

export type Circle = { id: string; label: string; type?: string };

let loaded: Promise<Circle[]> | null = null;

export function loadCircles(): Promise<Circle[]> {
  loaded ??= get(ref(db, 'circles'))
    .then(snap => communityOptions(snap.exists() ? snap.val() : null) as Circle[])
    .catch(() => { loaded = null; return BUILTIN_COMMUNITIES as Circle[]; });
  return loaded;
}

export const BUILTIN_CIRCLES = BUILTIN_COMMUNITIES as Circle[];
