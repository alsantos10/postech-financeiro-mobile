import { createContext, useContext, type ReactNode } from 'react';

import {
  DeleteReceipt,
  DownloadReceipt,
  UploadReceipt,
} from '@/features/transactions/application/ReceiptActions';

export interface ReceiptActions {
  deleteReceipt: DeleteReceipt;
  downloadReceipt: DownloadReceipt;
  uploadReceipt: UploadReceipt;
}

const ReceiptActionsContext = createContext<ReceiptActions | null>(null);

export function ReceiptActionsProvider({
  actions,
  children,
}: {
  actions: ReceiptActions;
  children: ReactNode;
}) {
  return (
    <ReceiptActionsContext.Provider value={actions}>
      {children}
    </ReceiptActionsContext.Provider>
  );
}

export function useReceiptActions(): ReceiptActions {
  const context = useContext(ReceiptActionsContext);
  if (!context) {
    throw new Error('useReceiptActions deve ser usado dentro de ReceiptActionsProvider');
  }

  return context;
}
