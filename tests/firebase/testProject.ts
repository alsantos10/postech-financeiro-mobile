export const demoProjectId = 'demo-postech-financeiro-mobile';

export function assertEmulatorTestEnvironment(): void {
  if (!demoProjectId.startsWith('demo-')) {
    throw new Error('Firebase integration tests must use a demo-* project.');
  }

  const firebaseConfigKeys = Object.keys(process.env).filter((key) =>
    key.startsWith('EXPO_PUBLIC_FIREBASE_'),
  );

  if (firebaseConfigKeys.length > 0) {
    throw new Error(
      'Firebase integration tests must not load app Firebase configuration from .env.local.',
    );
  }
}
