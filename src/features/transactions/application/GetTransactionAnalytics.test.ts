import type { Transaction } from '../domain/Transaction';
import type {
  TransactionCursor,
  TransactionPage,
} from '../domain/TransactionQuery';
import { getTransactionDateBounds } from '../domain/transactionDates';
import type { TransactionRepository } from '../domain/TransactionRepository';
import { GetTransactionAnalytics } from './GetTransactionAnalytics';
import { ListTransactions } from './ListTransactions';

function createTransaction(
  id: string,
  values: Pick<Transaction, 'type' | 'direction' | 'amountCents'> &
    Partial<Pick<Transaction, 'subtype' | 'operation' | 'category'>>,
): Transaction {
  const date = new Date();
  return {
    id,
    description: id,
    transactionDate: date,
    createdAt: date,
    ...values,
  };
}

describe('GetTransactionAnalytics', () => {
  it('aggregates all pages while keeping movement direction and uncategorized legacy outflows distinct', async () => {
    const transactionDate = new Date();
    const cursor: TransactionCursor = { transactionDate, id: 'page-1-last' };
    const firstPage: TransactionPage = {
      items: [
        createTransaction('deposit', {
          type: 'deposit',
          direction: 'inflow',
          amountCents: 5000,
        }),
        createTransaction('sent', {
          type: 'transfer',
          subtype: 'PIX',
          operation: 'sent',
          direction: 'outflow',
          category: 'food',
          amountCents: 3000,
        }),
      ],
      nextCursor: cursor,
    };
    const secondPage: TransactionPage = {
      items: [
        createTransaction('received', {
          type: 'transfer',
          subtype: 'PIX',
          operation: 'received',
          direction: 'inflow',
          amountCents: 2000,
        }),
        createTransaction('yield', {
          type: 'investment',
          subtype: 'Tesouro Direto',
          operation: 'yield',
          direction: 'inflow',
          amountCents: 300,
        }),
        createTransaction('legacy-payment', {
          type: 'payment',
          direction: 'outflow',
          amountCents: 700,
        }),
      ],
      nextCursor: null,
    };
    const repository: jest.Mocked<TransactionRepository> = {
      getBalanceCents: jest.fn(),
      list: jest
        .fn()
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce(secondPage),
      getById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    const { minimumDate, maximumDate } = getTransactionDateBounds();
    const analytics = await new GetTransactionAnalytics(new ListTransactions(repository)).execute({
      userId: 'user-1',
      fromDate: minimumDate,
      toDate: maximumDate,
    });

    expect(repository.list).toHaveBeenCalledTimes(2);
    expect(repository.list.mock.calls[0][0].filters.fromDate).toEqual(minimumDate);
    expect(repository.list.mock.calls[0][0].filters.toDate?.getHours()).toBe(23);
    expect(repository.list.mock.calls[1][0].cursor).toEqual(cursor);
    expect(analytics.transfers.find(({ subtype }) => subtype === 'PIX')).toEqual({
      subtype: 'PIX',
      sentCents: 3000,
      receivedCents: 2000,
    });
    expect(analytics.investments.find(({ subtype }) => subtype === 'Tesouro Direto')).toMatchObject({
      yieldCents: 300,
    });
    expect(analytics.outflowsByCategory).toEqual(
      expect.arrayContaining([
        { category: 'food', amountCents: 3000 },
        { category: null, amountCents: 700 },
      ]),
    );

    const monthlyTotal = analytics.monthlyCashFlow.reduce(
      (totals, row) => ({
        inflowCents: totals.inflowCents + row.inflowCents,
        outflowCents: totals.outflowCents + row.outflowCents,
      }),
      { inflowCents: 0, outflowCents: 0 },
    );
    expect(monthlyTotal).toEqual({ inflowCents: 7300, outflowCents: 3700 });
  });
});
