import { fireEvent, render, screen, act } from '@testing-library/react-native';
import { Pressable, Text, View } from 'react-native';

import type { AuthRepository } from '@/features/auth/domain/AuthRepository';
import type { AuthUser } from '@/features/auth/domain/AuthUser';
import { AuthProvider, useAuth } from './AuthContext';

const user: AuthUser = {
  uid: 'user-1',
  email: 'user@example.com',
  displayName: 'Test User',
};

function createAuthRepository() {
  let onUserChanged: (user: AuthUser | null) => void = () => {};
  let onError: (error: Error) => void = () => {};
  const unsubscribe = jest.fn();

  const repository: AuthRepository = {
    subscribe: jest.fn((handleUserChanged, handleError) => {
      onUserChanged = handleUserChanged;
      onError = handleError;
      return unsubscribe;
    }),
    signIn: jest.fn(async () => {
      onUserChanged(user);
    }),
    signUp: jest.fn(async () => user),
    sendPasswordReset: jest.fn(async () => {}),
    signOut: jest.fn(async () => {
      onUserChanged(null);
    }),
  };

  return {
    repository,
    emitUser: (nextUser: AuthUser | null) => onUserChanged(nextUser),
    emitError: (error: Error) => onError(error),
    unsubscribe,
  };
}

function AuthProbe() {
  const { user: currentUser, status, error, signIn, signUp, sendPasswordReset, signOut } =
    useAuth();

  return (
    <View>
      <Text testID="auth-status">{status}</Text>
      <Text testID="auth-user">{currentUser?.uid ?? 'anonymous'}</Text>
      <Text testID="auth-error">{error?.message ?? 'none'}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign in"
        onPress={() => void signIn('user@example.com', 'password')}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign up"
        onPress={() => void signUp('Test User', 'user@example.com', 'password')}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Reset password"
        onPress={() => void sendPasswordReset('user@example.com')}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        onPress={() => void signOut()}
      />
    </View>
  );
}

describe('AuthProvider', () => {
  it('restores a session and unsubscribes when unmounted', async () => {
    const { repository, emitUser, unsubscribe } = createAuthRepository();
    const { unmount } = await render(
      <AuthProvider repository={repository}>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-status').props.children).toBe('loading');

    await act(async () => {
      emitUser(user);
    });

    expect(screen.getByTestId('auth-status').props.children).toBe('authenticated');
    expect(screen.getByTestId('auth-user').props.children).toBe(user.uid);

    await unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('forwards auth operations and reflects repository session changes', async () => {
    const { repository } = createAuthRepository();
    await render(
      <AuthProvider repository={repository}>
        <AuthProbe />
      </AuthProvider>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(repository.signIn).toHaveBeenCalledWith('user@example.com', 'password');
    expect(screen.getByTestId('auth-status').props.children).toBe('authenticated');

    await fireEvent.press(screen.getByRole('button', { name: 'Reset password' }));
    expect(repository.sendPasswordReset).toHaveBeenCalledWith('user@example.com');

    await fireEvent.press(screen.getByRole('button', { name: 'Sign up' }));
    expect(repository.signUp).toHaveBeenCalledWith(
      'Test User',
      'user@example.com',
      'password',
    );
    expect(screen.getByTestId('auth-user').props.children).toBe(user.uid);

    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    expect(repository.signOut).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('auth-status').props.children).toBe('unauthenticated');
  });

  it('exposes subscription errors and clears them on the next session change', async () => {
    const { repository, emitError, emitUser } = createAuthRepository();
    await render(
      <AuthProvider repository={repository}>
        <AuthProbe />
      </AuthProvider>,
    );
    const subscriptionError = new Error('Session observer failed');

    await act(async () => {
      emitUser(user);
      emitError(subscriptionError);
    });

    expect(screen.getByTestId('auth-status').props.children).toBe('error');
    expect(screen.getByTestId('auth-user').props.children).toBe('anonymous');
    expect(screen.getByTestId('auth-error').props.children).toBe(subscriptionError.message);

    await act(async () => {
      emitUser(null);
    });

    expect(screen.getByTestId('auth-status').props.children).toBe('unauthenticated');
    expect(screen.getByTestId('auth-error').props.children).toBe('none');
  });
});
