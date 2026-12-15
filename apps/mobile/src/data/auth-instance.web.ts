// The web build (expo start --web): the browser's own storage.
import type { FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

export function makeAuth(app: FirebaseApp): Auth {
  return getAuth(app);
}
