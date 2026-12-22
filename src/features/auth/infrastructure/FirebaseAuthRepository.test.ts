import { FirebaseAuthRepository } from './FirebaseAuthRepository';
import {
  assertAuthStorageHealthy,
  onAuthStorageError,
  waitForAuthReady,
} from '@/shared/firebase/auth';
import { onAuthStateChanged, signInWithEmailAndPassword } from 'firebase/auth';

jest.mock('@/shared/firebase/auth', () => ({
  auth: {},
  assertAuthStorageHealthy: jest.fn(),
  waitForAuthReady: jest.fn(),
  onAuthStorageError: jest.fn(),
}));
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signOut: jest.fn(),
}));

describe('FirebaseAuthRepository secure readiness', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(waitForAuthReady).mockResolvedValue();
    jest.mocked(onAuthStorageError).mockReturnValue(jest.fn());
    jest.mocked(onAuthStateChanged).mockReturnValue(jest.fn());
  });

  it('does not subscribe if cancelled before readiness', async () => {
    let resolveReady: () => void = () => {};
    jest.mocked(waitForAuthReady).mockReturnValue(new Promise((resolve) => {
      resolveReady = resolve;
    }));
    const unsubscribeStorage = jest.fn();
    jest.mocked(onAuthStorageError).mockReturnValue(unsubscribeStorage);
    const unsubscribe = new FirebaseAuthRepository().subscribe(jest.fn(), jest.fn());
    unsubscribe();
    resolveReady();
    await Promise.resolve();

    expect(onAuthStateChanged).not.toHaveBeenCalled();
    expect(unsubscribeStorage).toHaveBeenCalledTimes(1);
  });

  it('reports a storage failure once and ignores later auth events', async () => {
    let storageError: (error: Error) => void = () => {};
    let authChanged: (user: null) => void = () => {};
    jest.mocked(onAuthStorageError).mockImplementation((listener) => {
      storageError = listener;
      return jest.fn();
    });
    jest.mocked(onAuthStateChanged).mockImplementation((_auth, listener) => {
      if (typeof listener === 'function') authChanged = listener;
      return jest.fn();
    });
    const onUser = jest.fn();
    const onError = jest.fn();
    new FirebaseAuthRepository().subscribe(onUser, onError);
    await Promise.resolve();
    const failure = new Error('storage');
    storageError(failure);
    storageError(failure);
    authChanged(null);

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onUser).not.toHaveBeenCalled();
  });

  it('does not start authentication when storage is unhealthy', async () => {
    jest.mocked(assertAuthStorageHealthy).mockImplementation(() => {
      throw new Error('storage');
    });
    await expect(new FirebaseAuthRepository().signIn('a@example.com', 'password')).rejects.toThrow(
      'storage',
    );
    expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('rejects if storage becomes unhealthy during authentication', async () => {
    jest.mocked(assertAuthStorageHealthy)
      .mockImplementationOnce(() => {})
      .mockImplementationOnce(() => {
        throw new Error('storage');
      });
    await expect(new FirebaseAuthRepository().signIn('a@example.com', 'password')).rejects.toThrow(
      'storage',
    );
    expect(signInWithEmailAndPassword).toHaveBeenCalledTimes(1);
  });
});
