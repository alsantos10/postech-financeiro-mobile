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
import { auth } from '@/shared/firebase/auth';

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
    return onAuthStateChanged(
      auth,
      (user) => onUserChanged(user ? toAuthUser(user) : null),
      onError,
    );
  }

  async signIn(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(auth, email, password);
  }

  async signUp(name: string, email: string, password: string): Promise<AuthUser> {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName: name });
    return {
      uid: credential.user.uid,
      email: credential.user.email,
      displayName: credential.user.displayName,
    };
  }

  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email);
  }

  async signOut(): Promise<void> {
    await signOut(auth);
  }
}
