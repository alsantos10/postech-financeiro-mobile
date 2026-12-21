import { render, screen } from '@testing-library/react-native';

import ProfileScreen from '@/app/(app)/profile';
import { useAuth } from '@/shared/contexts/AuthContext';

jest.mock('@/shared/contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

describe('ProfileScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the signed-in user name and email', async () => {
    jest.mocked(useAuth).mockReturnValue({
      user: { uid: 'user-1', displayName: 'Ana Teste', email: 'ana@example.com' },
      status: 'authenticated',
      error: null,
      signIn: jest.fn(async () => {}),
      signUp: jest.fn(async () => {}),
      sendPasswordReset: jest.fn(async () => {}),
      signOut: jest.fn(async () => {}),
    });

    await render(<ProfileScreen />);

    expect(screen.getByText('Dados da conta')).toBeTruthy();
    expect(screen.getByText('Nome')).toBeTruthy();
    expect(screen.getByText('Ana Teste')).toBeTruthy();
    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByText('ana@example.com')).toBeTruthy();
  });

  it('shows a fallback when the user has no name or email', async () => {
    jest.mocked(useAuth).mockReturnValue({
      user: { uid: 'user-1', displayName: null, email: null },
      status: 'authenticated',
      error: null,
      signIn: jest.fn(async () => {}),
      signUp: jest.fn(async () => {}),
      sendPasswordReset: jest.fn(async () => {}),
      signOut: jest.fn(async () => {}),
    });

    await render(<ProfileScreen />);

    expect(screen.getAllByText('-')).toHaveLength(2);
  });
});
