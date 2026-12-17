import type { AuthUser } from './AuthUser';

export interface AuthRepository {
  subscribe(
    onUserChanged: (user: AuthUser | null) => void,
    onError: (error: Error) => void,
  ): () => void;
  signIn(email: string, password: string): Promise<void>;
  signUp(name: string, email: string, password: string): Promise<AuthUser>;
  sendPasswordReset(email: string): Promise<void>;
  signOut(): Promise<void>;
}
