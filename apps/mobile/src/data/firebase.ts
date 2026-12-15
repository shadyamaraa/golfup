// The one Firebase app, on the same project as V1 (golfup-app): V1 and V2
// read and write the same data, so a score entered here shows on V1's
// boards at once. Screens never import this: they go through src/data/*.
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';
import { firebaseConfig } from '@ubgolf/core/config';
import { makeAuth } from './auth-instance';

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const auth = makeAuth(app);
export const FUNCTIONS_URL = `https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net`;
