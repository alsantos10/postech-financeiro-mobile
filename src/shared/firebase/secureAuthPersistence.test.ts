import { getReactNativePersistence, initializeAuth, signInWithEmailAndPassword, signOut } from '@firebase/auth';
import { deleteApp, initializeApp } from 'firebase/app';

import { createSecureAuthStorage, SECURE_AUTH_STORAGE_ERROR } from './secureAuthStorage';

jest.mock('@firebase/auth', () =>
  jest.requireActual(
    jest.requireActual<typeof import('path')>('path').join(
      process.cwd(),
      'node_modules',
      '@firebase',
      'auth',
      'dist',
      'rn',
      'index.js',
    ),
  ),
);

describe('Firebase React Native persistence integration', () => {
  it('restores a signed-in user and removes the persisted session on sign-out', async () => {
    const values = new Map<string, string>();
    const secure = {
      isAvailableAsync: async () => true,
      getItemAsync: async (key: string) => values.get(key) ?? null,
      setItemAsync: async (key: string, value: string) => {
        values.set(key, value);
      },
      deleteItemAsync: async (key: string) => {
        values.delete(key);
      },
    };
    const legacy = { multiRemove: async () => {} };
    const token = 'e30.eyJleHAiOjQxMDI0NDQ4MDB9.signature';
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      const response = url.includes('accounts:signInWithPassword')
        ? {
            localId: 'test-user',
            email: 'test@example.com',
            idToken: token,
            refreshToken: 'test-refresh-token',
            expiresIn: '3600',
            registered: true,
          }
        : { users: [{ localId: 'test-user', email: 'test@example.com', emailVerified: true }] };
      return { ok: true, status: 200, json: async () => response } as Response;
    });
    const name = 'secure-session-test';
    let app = initializeApp({ apiKey: 'test-key' }, name);
    const createAuth = () => {
      const storage = createSecureAuthStorage(secure, legacy, 'test-key', name);
      return initializeAuth(app, { persistence: getReactNativePersistence(storage) });
    };

    try {
      let auth = createAuth();
      await auth.authStateReady();
      await signInWithEmailAndPassword(auth, 'test@example.com', 'test-password');
      expect(auth.currentUser?.uid).toBe('test-user');
      await deleteApp(app);

      app = initializeApp({ apiKey: 'test-key' }, name);
      auth = createAuth();
      await auth.authStateReady();
      expect(auth.currentUser?.uid).toBe('test-user');
      await signOut(auth);
      await deleteApp(app);

      app = initializeApp({ apiKey: 'test-key' }, name);
      auth = createAuth();
      await auth.authStateReady();
      expect(auth.currentUser).toBeNull();
    } finally {
      await deleteApp(app);
      fetchMock.mockRestore();
    }
  });

  it('detects an unavailable store even when Firebase falls back to memory', async () => {
    const app = initializeApp({ apiKey: 'test-key' }, 'secure-storage-test');
    const storage = createSecureAuthStorage(
      {
        isAvailableAsync: async () => true,
        getItemAsync: async () => {
          throw new Error('storage read failed');
        },
        setItemAsync: async () => {},
        deleteItemAsync: async () => {},
      },
      { multiRemove: async () => {} },
      'test-key',
      app.name,
    );

    try {
      const auth = initializeAuth(app, { persistence: getReactNativePersistence(storage) });
      await auth.authStateReady();
      expect(() => storage.assertHealthy()).toThrow(
        expect.objectContaining({ code: SECURE_AUTH_STORAGE_ERROR }),
      );
    } finally {
      await deleteApp(app);
    }
  });
});
