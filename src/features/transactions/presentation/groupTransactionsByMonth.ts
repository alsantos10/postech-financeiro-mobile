import type { Transaction } from '@/features/transactions/domain/Transaction';

export interface TransactionMonthGroup {
  key: string;
  label: string;
  transactions: Transaction[];
}

export function groupTransactionsByMonth(
  transactions: readonly Transaction[],
): TransactionMonthGroup[] {
  const groups = new Map<string, TransactionMonthGroup>();

  for (const transaction of transactions) {
    const date = transaction.transactionDate;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const group = groups.get(key);

    if (group) {
      group.transactions.push(transaction);
      continue;
    }

    const monthLabel = new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric',
    }).format(date);

    groups.set(key, {
      key,
      label: `${monthLabel.charAt(0).toLocaleUpperCase('pt-BR')}${monthLabel.slice(1)}`,
      transactions: [transaction],
    });
  }

  return Array.from(groups.values());
}
