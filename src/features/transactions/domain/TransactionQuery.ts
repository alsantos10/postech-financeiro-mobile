import type { Transaction, TransactionSubtype, TransactionType } from './Transaction';

export interface TransactionFilters {
  type?: TransactionType;
  subtype?: TransactionSubtype;
  fromDate?: Date;
  toDate?: Date;
}

export interface TransactionCursor {
  transactionDate: Date;
  id: string;
}

export interface TransactionPage {
  items: Transaction[];
  nextCursor: TransactionCursor | null;
}

export const DEFAULT_TRANSACTION_PAGE_SIZE = 20;
