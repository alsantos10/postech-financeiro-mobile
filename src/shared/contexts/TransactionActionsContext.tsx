import { createContext, useContext, type ReactNode } from 'react';

import {
  CreateTransaction,
  DeleteTransaction,
  GetTransaction,
  GetTransactionBalance,
  UpdateTransaction,
} from '@/features/transactions/application/TransactionActions';
import { GetInvestmentOverview } from '@/features/transactions/application/GetInvestmentOverview';
import { GetTransactionAnalytics } from '@/features/transactions/application/GetTransactionAnalytics';
import { ListTransactions } from '@/features/transactions/application/ListTransactions';
import { TransactionCacheActions } from '@/features/transactions/application/TransactionCacheActions';

export interface TransactionActions {
  createTransaction: CreateTransaction;
  deleteTransaction: DeleteTransaction;
  getTransaction: GetTransaction;
  getTransactionBalance: GetTransactionBalance;
  getInvestmentOverview: GetInvestmentOverview;
  getTransactionAnalytics: GetTransactionAnalytics;
  listTransactions: ListTransactions;
  transactionCache: TransactionCacheActions;
  updateTransaction: UpdateTransaction;
}

const TransactionActionsContext = createContext<TransactionActions | null>(null);

export function TransactionActionsProvider({
  actions,
  children,
}: {
  actions: TransactionActions;
  children: ReactNode;
}) {
  return (
    <TransactionActionsContext.Provider value={actions}>
      {children}
    </TransactionActionsContext.Provider>
  );
}

export function useTransactionActions(): TransactionActions {
  const context = useContext(TransactionActionsContext);
  if (!context) {
    throw new Error('useTransactionActions deve ser usado dentro de TransactionActionsProvider');
  }

  return context;
}
