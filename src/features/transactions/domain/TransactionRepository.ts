import type { Transaction, TransactionReceipt } from './Transaction';
import type { TransactionFilters, TransactionCursor, TransactionPage } from './TransactionQuery';

export interface TransactionInput {
  type: Transaction['type'];
  subtype?: Transaction['subtype'];
  operation?: Transaction['operation'];
  category?: Transaction['category'];
  receipt?: TransactionReceipt | null;
  amountCents: number;
  description: string;
}

export interface CreateTransactionInput extends TransactionInput {
  transactionDate: Date;
}

export interface ListTransactionsQuery {
  userId: string;
  filters: TransactionFilters;
  pageSize: number;
  cursor?: TransactionCursor;
}

export interface TransactionRepository {
  getBalanceCents(userId: string): Promise<number>;
  list(query: ListTransactionsQuery): Promise<TransactionPage>;
  getById(userId: string, transactionId: string): Promise<Transaction | null>;
  create(userId: string, transaction: CreateTransactionInput): Promise<string>;
  update(userId: string, transactionId: string, transaction: TransactionInput): Promise<void>;
  delete(userId: string, transactionId: string): Promise<void>;
}
