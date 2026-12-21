import { createContext, useContext, type ReactNode } from 'react';

import type { RecentTransactionChanges } from '@/features/transactions/application/RecentTransactionChanges';

const RecentTransactionChangesContext = createContext<RecentTransactionChanges | null>(null);

export function RecentTransactionChangesProvider({
  changes,
  children,
}: {
  changes: RecentTransactionChanges;
  children: ReactNode;
}) {
  return (
    <RecentTransactionChangesContext.Provider value={changes}>
      {children}
    </RecentTransactionChangesContext.Provider>
  );
}

export function useRecentTransactionChanges(): RecentTransactionChanges {
  const context = useContext(RecentTransactionChangesContext);
  if (!context) {
    throw new Error('RecentTransactionChangesProvider não encontrado.');
  }
  return context;
}
