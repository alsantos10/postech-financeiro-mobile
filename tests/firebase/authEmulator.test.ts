import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  initializeAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth';

import { assertEmulatorTestEnvironment, demoProjectId } from './testProject';

let app: FirebaseApp;
let auth: Auth;

beforeAll(() => {
  assertEmulatorTestEnvironment();
  app = initializeApp(
    {
      apiKey: 'emulator-test-key',
      authDomain: 'localhost',
      projectId: demoProjectId,
      appId: '1:1234567890:web:emulator-test',
    },
    'auth-emulator-integration',
  );
  auth = initializeAuth(app, { persistence: inMemoryPersistence });
  connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
});

afterEach(async () => {
  if (auth.currentUser) {
    await signOut(auth);
  }
});

afterAll(async () => {
  await deleteApp(app);
});

describe('Firebase Auth Emulator', () => {
  it('creates an account, signs in, requests recovery and signs out', async () => {
    const email = `integration-${Date.now()}@example.com`;
    const password = 'TestPassword123!';
    const createdUser = await createUserWithEmailAndPassword(auth, email, password);
    const uid = createdUser.user.uid;

    await signOut(auth);
    expect(auth.currentUser).toBeNull();

    const signedInUser = await signInWithEmailAndPassword(auth, email, password);
    expect(signedInUser.user.uid).toBe(uid);

    await sendPasswordResetEmail(auth, email);
    await signOut(auth);
    expect(auth.currentUser).toBeNull();
  });
});
