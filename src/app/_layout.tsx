import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { FirebaseAuthRepository } from '@/features/auth/infrastructure/FirebaseAuthRepository';
import {
  CreateTransaction,
  DeleteTransaction,
  GetTransaction,
  GetTransactionBalance,
  UpdateTransaction,
} from '@/features/transactions/application/TransactionActions';
import { GetTransactionAnalytics } from '@/features/transactions/application/GetTransactionAnalytics';
import { ListTransactions } from '@/features/transactions/application/ListTransactions';
import { transactionRepository } from '@/features/transactions/infrastructure/transactionRepositoryInstance';
import { AuthProvider } from '@/shared/contexts/AuthContext';
import { RecentTransactionsProvider } from '@/shared/contexts/RecentTransactionsContext';
import { TransactionActionsProvider } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';

const authRepository = new FirebaseAuthRepository();
const listTransactions = new ListTransactions(transactionRepository);
const transactionActions = {
  createTransaction: new CreateTransaction(transactionRepository),
  deleteTransaction: new DeleteTransaction(transactionRepository),
  getTransaction: new GetTransaction(transactionRepository),
  getTransactionBalance: new GetTransactionBalance(transactionRepository),
  getTransactionAnalytics: new GetTransactionAnalytics(listTransactions),
  listTransactions,
  updateTransaction: new UpdateTransaction(transactionRepository),
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider repository={authRepository}>
        <TransactionActionsProvider actions={transactionActions}>
          <RecentTransactionsProvider>
            <ThemeProvider
              value={{
                ...DefaultTheme,
                colors: { ...DefaultTheme.colors, background: colors.background },
              }}>
              <StatusBar style="dark" />
              <Stack screenOptions={{ headerShown: false }} />
            </ThemeProvider>
          </RecentTransactionsProvider>
        </TransactionActionsProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
