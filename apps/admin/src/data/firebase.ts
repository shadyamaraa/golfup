// The one Firebase app, on the same project as V1 and the mobile app: the
// console reads and writes the same data. Pages never import this: they go
// through src/data/*.
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';
import { getAuth } from 'firebase/auth';
import { firebaseConfig } from '@ubgolf/core/config';

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const auth = getAuth(app);
export const FUNCTIONS_URL = `https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net`;
