import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import type { RecentTransactionChanges } from '@/features/transactions/application/RecentTransactionChanges';
import { RecentTransactionsSync } from './RecentTransactionsSync';

let mockUserId = 'user-1';
let mockFocused = true;
const mockRefreshBalance = jest.fn(async () => {});
const mockRefreshRecent = jest.fn(async () => {});
const mockCache = { refresh: jest.fn() };
const mockSubscribe = jest.fn<
  ReturnType<RecentTransactionChanges['subscribe']>,
  Parameters<RecentTransactionChanges['subscribe']>
>();
const mockChanges = { subscribe: mockSubscribe };

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    const focused = mockFocused;
    useEffect(() => (focused ? effect() : undefined), [effect, focused]);
  },
}));
jest.mock('@/shared/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: mockUserId } }) }));
jest.mock('@/shared/contexts/BalanceContext', () => ({
  useBalance: () => ({ refreshBalance: mockRefreshBalance }),
}));
jest.mock('@/shared/contexts/RecentTransactionsContext', () => ({
  useRecentTransactions: () => ({ refreshRecentTransactions: mockRefreshRecent }),
}));
jest.mock('@/shared/contexts/TransactionActionsContext', () => ({
  useTransactionActions: () => ({ transactionCache: mockCache }),
}));
jest.mock('@/shared/contexts/RecentTransactionChangesContext', () => ({
  useRecentTransactionChanges: () => mockChanges,
}));

describe('RecentTransactionsSync', () => {
  let onAppState: (state: AppStateStatus) => void;
  const originalAppState = Object.getOwnPropertyDescriptor(AppState, 'currentState');

  afterAll(() => {
    if (originalAppState) Object.defineProperty(AppState, 'currentState', originalAppState);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockUserId = 'user-1';
    mockFocused = true;
    Object.defineProperty(AppState, 'currentState', {
      configurable: true,
      writable: true,
      value: 'active',
    });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      onAppState = listener as (state: AppStateStatus) => void;
      return { remove: jest.fn() };
    });
    mockSubscribe.mockImplementation(() => jest.fn());
  });

  afterEach(() => jest.restoreAllMocks());

  it('refreshes both datasets and ignores callbacks from the previous user', async () => {
    const unsubscribe = jest.fn();
    mockSubscribe.mockReturnValueOnce(unsubscribe).mockReturnValue(jest.fn());
    const view = await render(<RecentTransactionsSync />);
    const oldChange = mockSubscribe.mock.calls[0][1];
    await act(async () => oldChange());
    expect(mockCache.refresh).toHaveBeenCalledWith('user-1');
    expect(mockRefreshBalance).toHaveBeenCalledWith({ invalidateCache: false });
    expect(mockRefreshRecent).toHaveBeenCalledWith({ invalidateCache: false });

    mockUserId = 'user-2';
    await view.rerender(<RecentTransactionsSync />);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(mockSubscribe.mock.calls[1][0]).toBe('user-2');
    await act(async () => oldChange());
    expect(mockCache.refresh).toHaveBeenCalledTimes(1);
    await act(async () => mockSubscribe.mock.calls[1][1]());
    expect(mockCache.refresh).toHaveBeenLastCalledWith('user-2');
  });

  it('unsubscribes in the background or without focus and resubscribes on return', async () => {
    const unsubscribe = jest.fn();
    mockSubscribe.mockReturnValue(unsubscribe);
    const view = await render(<RecentTransactionsSync />);
    await act(async () => onAppState('background'));
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    await act(async () => onAppState('active'));
    expect(mockSubscribe).toHaveBeenCalledTimes(2);
    mockFocused = false;
    await view.rerender(<RecentTransactionsSync />);
    expect(unsubscribe).toHaveBeenCalledTimes(2);
    mockFocused = true;
    await view.rerender(<RecentTransactionsSync />);
    expect(mockSubscribe).toHaveBeenCalledTimes(3);
  });

  it('shows connection errors and allows retrying the subscription', async () => {
    const unsubscribe = jest.fn();
    mockSubscribe.mockReturnValue(unsubscribe);
    await render(<RecentTransactionsSync />);
    await act(async () => mockSubscribe.mock.calls[0][2]());
    expect(screen.getByText(/Atualização automática aguardando conexão/)).toBeTruthy();
    await act(async () => mockSubscribe.mock.calls[0][3](new Error('acesso negado')));
    expect(screen.getByText(/acesso negado/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar reconectar atualização automática' }));
    expect(unsubscribe).toHaveBeenCalled();
    expect(mockSubscribe).toHaveBeenCalledTimes(2);
    await act(async () => mockSubscribe.mock.calls[1][1]());
    expect(screen.queryByText(/acesso negado/)).toBeNull();
  });
});
