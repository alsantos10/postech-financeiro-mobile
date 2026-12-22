import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { AuthRepository } from '@/features/auth/domain/AuthRepository';
import type { AuthUser } from '@/features/auth/domain/AuthUser';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  error: Error | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  repository,
  children,
}: {
  repository: AuthRepository;
  children: ReactNode;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [error, setError] = useState<Error | null>(null);

  useEffect(
    () =>
      repository.subscribe(
        (nextUser) => {
          setUser(nextUser);
          setStatus(nextUser ? 'authenticated' : 'unauthenticated');
          setError(null);
        },
        (nextError) => {
          setUser(null);
          setError(nextError);
          setStatus('error');
        },
      ),
    [repository],
  );

  const signIn = useCallback(
    (email: string, password: string) => repository.signIn(email, password),
    [repository],
  );
  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const newUser = await repository.signUp(name, email, password);
      setUser(newUser);
      setStatus('authenticated');
      setError(null);
    },
    [repository],
  );
  const sendPasswordReset = useCallback(
    (email: string) => repository.sendPasswordReset(email),
    [repository],
  );
  const signOut = useCallback(() => repository.signOut(), [repository]);

  const value = useMemo(
    () => ({ user, status, error, signIn, signUp, sendPasswordReset, signOut }),
    [user, status, error, signIn, signUp, sendPasswordReset, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }

  return context;
}
