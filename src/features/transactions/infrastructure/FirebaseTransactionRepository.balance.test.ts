import {
  collection,
  getAggregateFromServer,
  query,
  sum,
  where,
} from 'firebase/firestore';

import type { Firestore } from 'firebase/firestore';
import { FirebaseTransactionRepository } from './FirebaseTransactionRepository';

jest.mock('firebase/firestore', () => {
  const actual = jest.requireActual('firebase/firestore');
  return {
    ...actual,
    collection: jest.fn(() => 'transaction-collection'),
    getAggregateFromServer: jest.fn(),
    query: jest.fn((...constraints: unknown[]) => constraints),
    sum: jest.fn((field: string) => ({ field })),
    where: jest.fn((...args: unknown[]) => args),
  };
});

const aggregate = jest.mocked(getAggregateFromServer);

function aggregateSnapshot(total: number | null) {
  return {
    data: () => ({ total }),
  } as unknown as Awaited<ReturnType<typeof getAggregateFromServer>>;
}

describe('FirebaseTransactionRepository.getBalanceCents', () => {
  const repository = new FirebaseTransactionRepository({} as Firestore);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('subtracts all expenses from all income aggregates', async () => {
    aggregate
      .mockResolvedValueOnce(aggregateSnapshot(12500))
      .mockResolvedValueOnce(aggregateSnapshot(0))
      .mockResolvedValueOnce(aggregateSnapshot(3275))
      .mockResolvedValueOnce(aggregateSnapshot(0));

    await expect(repository.getBalanceCents('user-1')).resolves.toBe(9225);

    expect(collection).toHaveBeenCalledWith(
      {},
      'users',
      'user-1',
      'transactions',
    );
    expect(where).toHaveBeenNthCalledWith(1, 'direction', '==', 'inflow');
    expect(where).toHaveBeenNthCalledWith(2, 'direction', '==', 'income');
    expect(where).toHaveBeenNthCalledWith(3, 'direction', '==', 'outflow');
    expect(where).toHaveBeenNthCalledWith(4, 'direction', '==', 'expense');
    expect(sum).toHaveBeenCalledTimes(4);
    expect(sum).toHaveBeenCalledWith('amountCents');
    expect(aggregate).toHaveBeenCalledTimes(4);
    expect(query).toHaveBeenCalledTimes(4);
  });

  it('treats missing totals as zero and rejects unsafe aggregate values', async () => {
    aggregate
      .mockResolvedValueOnce(aggregateSnapshot(null))
      .mockResolvedValueOnce(aggregateSnapshot(null))
      .mockResolvedValueOnce(aggregateSnapshot(null))
      .mockResolvedValueOnce(aggregateSnapshot(null));
    await expect(repository.getBalanceCents('user-1')).resolves.toBe(0);

    aggregate
      .mockResolvedValueOnce(aggregateSnapshot(Number.MAX_SAFE_INTEGER + 1))
      .mockResolvedValueOnce(aggregateSnapshot(0))
      .mockResolvedValueOnce(aggregateSnapshot(0))
      .mockResolvedValueOnce(aggregateSnapshot(0));
    await expect(repository.getBalanceCents('user-1')).rejects.toThrow(
      'O saldo calculado excede o valor numérico seguro.',
    );
  });
});
