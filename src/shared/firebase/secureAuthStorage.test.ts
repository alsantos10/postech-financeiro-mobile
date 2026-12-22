import { createSecureAuthStorage, SECURE_AUTH_STORAGE_ERROR } from './secureAuthStorage';

function createStores() {
  const values = new Map<string, string>();
  const secure = {
    isAvailableAsync: jest.fn(async () => true),
    getItemAsync: jest.fn(async (key: string) => values.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      values.delete(key);
    }),
  };
  const legacyValues = new Map([
    ['firebase:authUser:api:app', 'legacy session'],
    ['firebase:redirectUser:api:app', 'legacy redirect'],
    ['firebase:persistence:api:app', 'legacy persistence'],
    ['firebase:authUser:other:app', 'other project'],
    ['unrelated', 'other data'],
  ]);
  const legacy = {
    multiRemove: jest.fn(async (keys: string[]) => {
      keys.forEach((key) => legacyValues.delete(key));
    }),
  };
  return { secure, legacy, values, legacyValues };
}

describe('secure Firebase persistence storage', () => {
  it('removes only this app’s legacy session and restores and removes secure values', async () => {
    const { secure, legacy, legacyValues } = createStores();
    const storage = createSecureAuthStorage(secure, legacy, 'api', 'app');
    const key = 'firebase:authUser:api:app';

    await storage.setItem(key, '{"uid":"one"}');
    const restored = createSecureAuthStorage(secure, legacy, 'api', 'app');
    expect(await restored.getItem(key)).toBe('{"uid":"one"}');
    await restored.removeItem(key);
    expect(await restored.getItem(key)).toBeNull();
    expect([...legacyValues.entries()]).toEqual([
      ['firebase:authUser:other:app', 'other project'],
      ['unrelated', 'other data'],
    ]);
  });

  it('maps Firebase keys without collisions and prepares only once concurrently', async () => {
    const { secure, legacy } = createStores();
    const storage = createSecureAuthStorage(secure, legacy, 'api', 'app');
    await Promise.all([
      storage.setItem('a:b', '"first"'),
      storage.setItem('a_b', '"second"'),
      storage.setItem('a.😀', '"third"'),
    ]);

    expect(await storage.getItem('a:b')).toBe('"first"');
    expect(await storage.getItem('a_b')).toBe('"second"');
    expect(await storage.getItem('a.😀')).toBe('"third"');
    expect(legacy.multiRemove).toHaveBeenCalledTimes(1);
    for (const [key] of secure.setItemAsync.mock.calls) {
      expect(key).toMatch(/^[a-zA-Z0-9._-]+$/);
    }
  });

  it('fails closed if the availability probe or legacy cleanup fails', async () => {
    for (const failedOperation of ['availability', 'probe', 'legacy'] as const) {
      const { secure, legacy } = createStores();
      if (failedOperation === 'availability') secure.isAvailableAsync.mockResolvedValue(false);
      if (failedOperation === 'probe') secure.setItemAsync.mockRejectedValueOnce(new Error('probe'));
      if (failedOperation === 'legacy') legacy.multiRemove.mockRejectedValueOnce(new Error('legacy'));
      const storage = createSecureAuthStorage(secure, legacy, 'api', 'app');
      const onError = jest.fn();
      storage.onError(onError);

      await expect(storage.prepare()).rejects.toMatchObject({ code: SECURE_AUTH_STORAGE_ERROR });
      await expect(storage.getItem('user')).rejects.toMatchObject({
        code: SECURE_AUTH_STORAGE_ERROR,
      });
      expect(onError).toHaveBeenCalledTimes(1);
    }
  });

  it.each(['read', 'write', 'remove', 'invalid JSON'] as const)(
    'reports %s failures after initialization and blocks future operations',
    async (operation) => {
      const { secure } = createStores();
      const storage = createSecureAuthStorage(secure, createStores().legacy, 'api', 'app');
      await storage.prepare();
      const onError = jest.fn();
      storage.onError(onError);
      if (operation === 'read') secure.getItemAsync.mockRejectedValueOnce(new Error('read'));
      if (operation === 'write') secure.setItemAsync.mockRejectedValueOnce(new Error('write'));
      if (operation === 'remove') secure.deleteItemAsync.mockRejectedValueOnce(new Error('remove'));
      if (operation === 'invalid JSON') secure.getItemAsync.mockResolvedValueOnce('not json');

      const attempt =
        operation === 'write'
          ? storage.setItem('user', '{}')
          : operation === 'remove'
            ? storage.removeItem('user')
            : storage.getItem('user');
      await expect(attempt).rejects.toMatchObject({ code: SECURE_AUTH_STORAGE_ERROR });
      await expect(storage.setItem('user', '{}')).rejects.toMatchObject({
        code: SECURE_AUTH_STORAGE_ERROR,
      });
      expect(onError).toHaveBeenCalledTimes(1);
    },
  );
});
