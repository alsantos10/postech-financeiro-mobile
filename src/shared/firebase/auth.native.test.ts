import { SECURE_AUTH_STORAGE_ERROR } from './secureAuthStorage';

jest.mock('./config', () => ({
  firebaseApp: { name: '[DEFAULT]', options: { apiKey: 'api' } },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { multiRemove: jest.fn() },
}));
jest.mock('expo-secure-store', () => ({
  isAvailableAsync: jest.fn(),
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock('@firebase/auth', () => ({
  initializeAuth: jest.fn(),
  getAuth: jest.fn(),
  getReactNativePersistence: jest.fn((storage) => storage),
  setPersistence: jest.fn(),
  signOut: jest.fn(),
}));

describe('native Firebase auth initialization', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  function setup(existing = false) {
    const firebase = jest.requireMock('@firebase/auth');
    const secure = jest.requireMock('expo-secure-store');
    const legacy = jest.requireMock('@react-native-async-storage/async-storage').default;
    const auth = { authStateReady: jest.fn(async () => {}) };
    secure.isAvailableAsync.mockResolvedValue(true);
    secure.getItemAsync.mockResolvedValue(null);
    secure.setItemAsync.mockResolvedValue(undefined);
    secure.deleteItemAsync.mockResolvedValue(undefined);
    legacy.multiRemove.mockResolvedValue(undefined);
    firebase.signOut.mockResolvedValue(undefined);
    firebase.setPersistence.mockResolvedValue(undefined);
    firebase.getAuth.mockReturnValue(auth);
    if (existing) {
      firebase.initializeAuth.mockImplementation(() => {
        throw Object.assign(new Error('already initialized'), { code: 'auth/already-initialized' });
      });
    } else {
      firebase.initializeAuth.mockReturnValue(auth);
    }
    return { firebase, secure, auth };
  }

  it('shares initialization and signs out an existing instance before changing persistence', async () => {
    const { firebase, secure } = setup(true);
    const values = new Map<string, string>();
    secure.setItemAsync.mockImplementation(async (key: string, value: string) => {
      values.set(key, value);
    });
    secure.getItemAsync.mockImplementation(async (key: string) => values.get(key) ?? null);
    secure.deleteItemAsync.mockImplementation(async (key: string) => {
      values.delete(key);
    });
    const { waitForAuthReady, auth } =
      jest.requireActual<typeof import('./auth.native')>('./auth.native');
    const storage = firebase.getReactNativePersistence.mock.results[0].value;
    const key = 'firebase:authUser:api:[DEFAULT]';
    await storage.setItem(key, '{"uid":"old"}');
    const first = waitForAuthReady();
    expect(waitForAuthReady()).toBe(first);
    await first;

    expect(firebase.signOut).toHaveBeenCalledTimes(1);
    expect(firebase.signOut).toHaveBeenCalledWith(auth);
    expect(firebase.setPersistence).toHaveBeenCalledTimes(1);
    expect(secure.deleteItemAsync).toHaveBeenCalledTimes(2);
    expect(await storage.getItem(key)).toBeNull();
    expect(firebase.signOut.mock.invocationCallOrder[0]).toBeLessThan(
      firebase.setPersistence.mock.invocationCallOrder[0],
    );
  });

  it('rejects initialization even if Firebase swallows a secure storage read failure', async () => {
    const { firebase, secure, auth } = setup();
    secure.getItemAsync.mockRejectedValue(new Error('read failure'));
    auth.authStateReady.mockImplementation(async () => {
      const storage = firebase.getReactNativePersistence.mock.calls[0][0];
      await storage.getItem('firebase:authUser:api:[DEFAULT]').catch(() => {});
    });
    const { waitForAuthReady } =
      jest.requireActual<typeof import('./auth.native')>('./auth.native');

    await expect(waitForAuthReady()).rejects.toMatchObject({ code: SECURE_AUTH_STORAGE_ERROR });
    expect(firebase.setPersistence).not.toHaveBeenCalled();
  });
});
