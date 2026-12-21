import type { Transaction } from '../domain/Transaction';
import type {
  TransactionCursor,
  TransactionPage,
} from '../domain/TransactionQuery';
import type {
  ListTransactionsQuery,
  TransactionRepository,
} from '../domain/TransactionRepository';
import { GetInvestmentOverview } from './GetInvestmentOverview';
import { ListTransactions } from './ListTransactions';

function createTransaction(
  id: string,
  values: Pick<Transaction, 'subtype' | 'operation' | 'amountCents' | 'direction'>,
  transactionDate = new Date(),
): Transaction {
  return {
    id,
    type: 'investment',
    description: id,
    transactionDate,
    createdAt: transactionDate,
    ...values,
  };
}

describe('GetInvestmentOverview', () => {
  it('aggregates all investment operations by subtype across pages', async () => {
    const now = new Date();
    const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15, 12);
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 15, 12);
    const cursor: TransactionCursor = { transactionDate: previousMonth, id: 'page-1-last' };
    const firstPage: TransactionPage = {
      items: [
        createTransaction('contribution', {
          subtype: 'Fundos de investimento',
          operation: 'contribution',
          direction: 'outflow',
          amountCents: 10000,
        }, previousMonth),
      ],
      nextCursor: cursor,
    };
    const secondPage: TransactionPage = {
      items: [
        createTransaction('redemption', {
          subtype: 'Fundos de investimento',
          operation: 'redemption',
          direction: 'inflow',
          amountCents: 2000,
        }, currentMonth),
        createTransaction('yield', {
          subtype: 'Tesouro Direto',
          operation: 'yield',
          direction: 'inflow',
          amountCents: 500,
        }, currentMonth),
        createTransaction('legacy', {
          subtype: 'Previdência Privada',
          direction: 'outflow',
          amountCents: 250,
        }, currentMonth),
      ],
      nextCursor: null,
    };
    const repository: jest.Mocked<TransactionRepository> = {
      getBalanceCents: jest.fn(),
      list: jest
        .fn(
          async (_query: ListTransactionsQuery): Promise<TransactionPage> => firstPage,
        )
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce(secondPage),
      getById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const overview = await new GetInvestmentOverview(new ListTransactions(repository)).execute(
      'user-1',
    );

    expect(repository.list).toHaveBeenCalledTimes(2);
    expect(repository.list.mock.calls[0][0].filters).toEqual({ type: 'investment' });
    expect(repository.list.mock.calls[1][0].cursor).toEqual(cursor);
    expect(overview.totalVolumeCents).toBe(12750);
    expect(overview.monthlyProgression.slice(-2).map((point) => point.cumulativeNetCents)).toEqual([
      10000,
      8500,
    ]);
    expect(overview.monthlyProgression.slice(-2).map((point) => point.netMovementCents)).toEqual([
      10000,
      -1500,
    ]);
    expect(overview.rows).toEqual(
      expect.arrayContaining([
        {
          subtype: 'Fundos de investimento',
          volumeCents: 12000,
          contributionCents: 10000,
          redemptionCents: 2000,
          yieldCents: 0,
          unclassifiedCents: 0,
        },
        {
          subtype: 'Tesouro Direto',
          volumeCents: 500,
          contributionCents: 0,
          redemptionCents: 0,
          yieldCents: 500,
          unclassifiedCents: 0,
        },
        {
          subtype: 'Previdência Privada',
          volumeCents: 250,
          contributionCents: 0,
          redemptionCents: 0,
          yieldCents: 0,
          unclassifiedCents: 250,
        },
      ]),
    );
  });
});
