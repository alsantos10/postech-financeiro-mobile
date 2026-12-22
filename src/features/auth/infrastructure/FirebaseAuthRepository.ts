import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';

import type { AuthRepository } from '../domain/AuthRepository';
import type { AuthUser } from '../domain/AuthUser';
import {
  assertAuthStorageHealthy,
  auth,
  onAuthStorageError,
  waitForAuthReady,
} from '@/shared/firebase/auth';

function toAuthUser(user: NonNullable<typeof auth.currentUser>): AuthUser {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
  };
}

export class FirebaseAuthRepository implements AuthRepository {
  subscribe(
    onUserChanged: (user: AuthUser | null) => void,
    onError: (error: Error) => void,
  ): () => void {
    let active = true;
    let failed = false;
    let unsubscribeAuth: (() => void) | undefined;
    const reportError = (error: Error) => {
      if (active && !failed) {
        failed = true;
        onError(error);
      }
    };
    const unsubscribeStorage = onAuthStorageError(reportError);

    void waitForAuthReady().then(
      () => {
        if (!active || failed) return;
        unsubscribeAuth = onAuthStateChanged(
          auth,
          (user) => {
            if (active && !failed) onUserChanged(user ? toAuthUser(user) : null);
          },
          reportError,
        );
      },
      reportError,
    );

    return () => {
      active = false;
      unsubscribeStorage();
      unsubscribeAuth?.();
    };
  }

  async signIn(email: string, password: string): Promise<void> {
    await waitForAuthReady();
    assertAuthStorageHealthy();
    await signInWithEmailAndPassword(auth, email, password);
    assertAuthStorageHealthy();
  }

  async signUp(name: string, email: string, password: string): Promise<AuthUser> {
    await waitForAuthReady();
    assertAuthStorageHealthy();
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name });
    assertAuthStorageHealthy();
    return {
      uid: credential.user.uid,
      email: credential.user.email,
      displayName: credential.user.displayName,
    };
  }

  async sendPasswordReset(email: string): Promise<void> {
    await waitForAuthReady();
    assertAuthStorageHealthy();
    await sendPasswordResetEmail(auth, email);
    assertAuthStorageHealthy();
  }

  async signOut(): Promise<void> {
    await waitForAuthReady();
    assertAuthStorageHealthy();
    await signOut(auth);
    assertAuthStorageHealthy();
  }
}
