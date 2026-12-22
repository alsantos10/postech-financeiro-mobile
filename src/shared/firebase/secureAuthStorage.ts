export const SECURE_AUTH_STORAGE_ERROR = 'auth/secure-storage-unavailable';

export class SecureAuthStorageError extends Error {
  readonly code = SECURE_AUTH_STORAGE_ERROR;

  constructor(cause: unknown) {
    super('Secure authentication storage is unavailable.', { cause });
    this.name = 'SecureAuthStorageError';
  }
}

interface SecureStorage {
  isAvailableAsync(): Promise<boolean>;
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

interface LegacyStorage {
  multiRemove(keys: string[]): Promise<void>;
}

function secureKey(key: string): string {
  let encoded = '';
  for (let index = 0; index < key.length; index += 1) {
    encoded += key.charCodeAt(index).toString(16).padStart(4, '0');
  }
  return `firebase_${encoded}`;
}

export function createSecureAuthStorage(
  secure: SecureStorage,
  legacy: LegacyStorage,
  apiKey: string,
  appName: string,
) {
  let failure: SecureAuthStorageError | undefined;
  let preparation: Promise<void> | undefined;
  const listeners = new Set<(error: SecureAuthStorageError) => void>();

  function assertHealthy(): void {
    if (failure) throw failure;
  }

  function recordFailure(cause: unknown): SecureAuthStorageError {
    if (!failure) {
      const error = new SecureAuthStorageError(cause);
      failure = error;
      listeners.forEach((listener) => listener(error));
    }
    return failure;
  }

  function prepare(): Promise<void> {
    if (!preparation) {
      preparation = (async () => {
        try {
          if (!(await secure.isAvailableAsync())) {
            throw new Error('Secure storage is not available.');
          }
          await secure.setItemAsync('firebase_probe', 'ok');
          await secure.deleteItemAsync('firebase_probe');
          await legacy.multiRemove(
            ['authUser', 'redirectUser', 'persistence'].map(
              (key) => `firebase:${key}:${apiKey}:${appName}`,
            ),
          );
          assertHealthy();
        } catch (error) {
          throw recordFailure(error);
        }
      })();
    }
    return preparation;
  }

  async function run<T>(operation: () => Promise<T>): Promise<T> {
    try {
      await prepare();
      assertHealthy();
      const result = await operation();
      assertHealthy();
      return result;
    } catch (error) {
      throw recordFailure(error);
    }
  }

  return {
    prepare,
    assertHealthy,
    onError(listener: (error: SecureAuthStorageError) => void): () => void {
      listeners.add(listener);
      if (failure) listener(failure);
      return () => listeners.delete(listener);
    },
    getItem: (key: string) =>
      run(async () => {
        const value = await secure.getItemAsync(secureKey(key));
        if (value !== null) JSON.parse(value);
        return value;
      }),
    setItem: (key: string, value: string) =>
      run(() => secure.setItemAsync(secureKey(key), value)),
    removeItem: (key: string) => run(() => secure.deleteItemAsync(secureKey(key))),
  };
}
