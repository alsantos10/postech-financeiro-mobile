import {
  DEFAULT_TRANSACTION_PAGE_SIZE,
  type TransactionFilters,
  type TransactionCursor,
  type TransactionPage,
} from '../domain/TransactionQuery';
import {
  INVESTMENT_SUBTYPES,
  TRANSACTION_TYPES,
  TRANSFER_SUBTYPES,
} from '../domain/Transaction';
import { isTransactionDateSelectable } from '../domain/transactionDates';
import type { TransactionRepository } from '../domain/TransactionRepository';

export interface ListTransactionsInput {
  userId: string;
  filters?: TransactionFilters;
  pageSize?: number;
  cursor?: TransactionCursor;
}

export class ListTransactions {
  constructor(private readonly repository: TransactionRepository) {}

  async execute({
    userId,
    filters = {},
    pageSize = DEFAULT_TRANSACTION_PAGE_SIZE,
    cursor,
  }: ListTransactionsInput): Promise<TransactionPage> {
    if (!userId.trim()) {
      throw new Error('O usuário é obrigatório para listar transações.');
    }

    if (!Number.isSafeInteger(pageSize) || pageSize <= 0) {
      throw new RangeError('O tamanho da página deve ser um inteiro positivo.');
    }

    if (filters.subtype) {
      const validSubtypes =
        filters.type === TRANSACTION_TYPES.INVESTMENT
          ? INVESTMENT_SUBTYPES
          : filters.type === TRANSACTION_TYPES.TRANSFER
            ? TRANSFER_SUBTYPES
            : [];
      if (!validSubtypes.some((subtype) => subtype === filters.subtype)) {
        throw new Error('O subtipo exige um tipo de transação compatível.');
      }
    }

    if (
      filters.fromDate &&
      (!Number.isFinite(filters.fromDate.getTime()) ||
        (filters.toDate && filters.fromDate > filters.toDate))
    ) {
      throw new RangeError('O período informado para as transações é inválido.');
    }

    if (filters.toDate && !Number.isFinite(filters.toDate.getTime())) {
      throw new RangeError('O período informado para as transações é inválido.');
    }

    const referenceDate = new Date();
    if (
      (filters.fromDate && !isTransactionDateSelectable(filters.fromDate, referenceDate)) ||
      (filters.toDate && !isTransactionDateSelectable(filters.toDate, referenceDate))
    ) {
      throw new RangeError('O período deve estar entre hoje e os últimos 90 dias.');
    }

    if (cursor && (!cursor.id.trim() || !Number.isFinite(cursor.transactionDate.getTime()))) {
      throw new RangeError('O cursor de paginação é inválido.');
    }

    return this.repository.list({ userId, filters, pageSize, cursor });
  }
}
