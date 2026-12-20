import type { Transaction } from '@/features/transactions/domain/Transaction';
import { groupTransactionsByMonth } from './groupTransactionsByMonth';

function createTransaction(id: string, transactionDate: Date): Transaction {
  return {
    id,
    type: 'payment',
    direction: 'outflow',
    amountCents: 1000,
    description: id,
    transactionDate,
    createdAt: transactionDate,
  };
}

describe('groupTransactionsByMonth', () => {
  it('groups transactions by month while preserving their original order', () => {
    const transactions = [
      createTransaction('february-newest', new Date(2026, 1, 25)),
      createTransaction('february-older', new Date(2026, 1, 2)),
      createTransaction('january', new Date(2026, 0, 31)),
    ];

    expect(groupTransactionsByMonth(transactions)).toEqual([
      {
        key: '2026-02',
        label: 'Fevereiro de 2026',
        transactions: [transactions[0], transactions[1]],
      },
      {
        key: '2026-01',
        label: 'Janeiro de 2026',
        transactions: [transactions[2]],
      },
    ]);
  });

  it('returns no groups when there are no transactions', () => {
    expect(groupTransactionsByMonth([])).toEqual([]);
  });
});
