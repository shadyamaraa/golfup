// On a phone the member's Firebase identity is kept in AsyncStorage, so the
// app opens signed in. (The web build has its own file: auth-instance.web.ts.)
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
// From @firebase/auth (what firebase/auth re-exports): its React Native build
// and types carry getReactNativePersistence; firebase/auth's types do not.
import { initializeAuth, getAuth, getReactNativePersistence, type Auth } from '@firebase/auth';

export function makeAuth(app: FirebaseApp): Auth {
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Already made (a fast refresh while developing).
    return getAuth(app);
  }
}
