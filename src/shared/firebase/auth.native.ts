import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  setPersistence,
  signOut,
  type Auth,
} from '@firebase/auth';
import * as SecureStore from 'expo-secure-store';

import { firebaseApp } from './config';
import { createSecureAuthStorage, type SecureAuthStorageError } from './secureAuthStorage';

const apiKey = firebaseApp.options.apiKey;
if (!apiKey) throw new Error('Missing Firebase configuration: apiKey');

const secureStorage = createSecureAuthStorage(SecureStore, AsyncStorage, apiKey, firebaseApp.name);
const securePersistence = getReactNativePersistence(secureStorage);
let existingAuth = false;

function isAuthAlreadyInitialized(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'auth/already-initialized'
  );
}

function initializeFirebaseAuth(): Auth {
  try {
    return initializeAuth(firebaseApp, {
      persistence: securePersistence,
    });
  } catch (error) {
    if (isAuthAlreadyInitialized(error)) {
      existingAuth = true;
      return getAuth(firebaseApp);
    }

    throw error;
  }
}

export const auth = initializeFirebaseAuth();

let initialization: Promise<void> | undefined;

export function waitForAuthReady(): Promise<void> {
  if (!initialization) {
    initialization = (async () => {
      await secureStorage.prepare();
      await auth.authStateReady();
      secureStorage.assertHealthy();
      if (existingAuth) {
        await signOut(auth);
        await secureStorage.removeItem(`firebase:authUser:${apiKey}:${firebaseApp.name}`);
      }
      await setPersistence(auth, securePersistence);
      secureStorage.assertHealthy();
    })();
  }
  return initialization;
}

export const assertAuthStorageHealthy = secureStorage.assertHealthy;
export const onAuthStorageError = (listener: (error: SecureAuthStorageError) => void) =>
  secureStorage.onError(listener);
