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
import { TransactionCacheActions } from '@/features/transactions/application/TransactionCacheActions';
import { GetTransactionAnalytics } from '@/features/transactions/application/GetTransactionAnalytics';
import { ListTransactions } from '@/features/transactions/application/ListTransactions';
import {
  DeleteReceipt,
  DownloadReceipt,
  UploadReceipt,
} from '@/features/transactions/application/ReceiptActions';
import { GetInvestmentOverview } from '@/features/transactions/application/GetInvestmentOverview';
import { FirebaseReceiptStorage } from '@/features/transactions/infrastructure/FirebaseReceiptStorage';
import { FirebaseRecentTransactionChanges } from '@/features/transactions/infrastructure/FirebaseRecentTransactionChanges';
import {
  transactionDataCache,
  transactionRepository,
} from '@/features/transactions/infrastructure/transactionRepositoryInstance';
import { AuthProvider } from '@/shared/contexts/AuthContext';
import { RecentTransactionsProvider } from '@/shared/contexts/RecentTransactionsContext';
import { RecentTransactionChangesProvider } from '@/shared/contexts/RecentTransactionChangesContext';
import { ReceiptActionsProvider } from '@/shared/contexts/ReceiptActionsContext';
import { TransactionActionsProvider } from '@/shared/contexts/TransactionActionsContext';
import { colors } from '@/shared/theme/colors';
import { firestore, storage } from '@/shared/firebase/config';

const authRepository = new FirebaseAuthRepository();
const recentTransactionChanges = new FirebaseRecentTransactionChanges(firestore);
const receiptStorage = new FirebaseReceiptStorage(storage);
const listTransactions = new ListTransactions(transactionRepository);
const getInvestmentOverview = new GetInvestmentOverview(listTransactions);
const receiptActions = {
  deleteReceipt: new DeleteReceipt(receiptStorage),
  downloadReceipt: new DownloadReceipt(receiptStorage),
  uploadReceipt: new UploadReceipt(receiptStorage),
};
const transactionActions = {
  createTransaction: new CreateTransaction(transactionRepository),
  deleteTransaction: new DeleteTransaction(transactionRepository),
  getInvestmentOverview,
  getTransaction: new GetTransaction(transactionRepository),
  getTransactionBalance: new GetTransactionBalance(transactionRepository),
  getTransactionAnalytics: new GetTransactionAnalytics(listTransactions),
  listTransactions,
  transactionCache: new TransactionCacheActions(transactionDataCache),
  updateTransaction: new UpdateTransaction(transactionRepository),
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider repository={authRepository}>
        <ReceiptActionsProvider actions={receiptActions}>
          <TransactionActionsProvider actions={transactionActions}>
            <RecentTransactionChangesProvider changes={recentTransactionChanges}>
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
            </RecentTransactionChangesProvider>
          </TransactionActionsProvider>
        </ReceiptActionsProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
