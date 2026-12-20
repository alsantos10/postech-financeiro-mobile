import {
  INVESTMENT_OPERATIONS,
  INVESTMENT_SUBTYPES,
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
  TRANSFER_OPERATIONS,
  TRANSFER_SUBTYPES,
  type Transaction,
  type TransactionCategory,
} from '../domain/Transaction';
import type { TransactionFilters } from '../domain/TransactionQuery';
import { DEFAULT_TRANSACTION_PAGE_SIZE } from '../domain/TransactionQuery';
import { endOfTransactionDay, startOfTransactionDay } from '../domain/transactionDates';
import { ListTransactions } from './ListTransactions';

export interface TransferAnalyticsRow {
  subtype: (typeof TRANSFER_SUBTYPES)[number];
  sentCents: number;
  receivedCents: number;
}

export interface InvestmentAnalyticsRow {
  subtype: (typeof INVESTMENT_SUBTYPES)[number];
  contributionCents: number;
  redemptionCents: number;
  yieldCents: number;
  unclassifiedCents: number;
}

export interface OutflowCategoryAnalyticsRow {
  category: TransactionCategory | null;
  amountCents: number;
}

export interface MonthlyCashFlowAnalyticsRow {
  key: string;
  label: string;
  inflowCents: number;
  outflowCents: number;
}

export interface TransactionAnalytics {
  transfers: TransferAnalyticsRow[];
  investments: InvestmentAnalyticsRow[];
  outflowsByCategory: OutflowCategoryAnalyticsRow[];
  monthlyCashFlow: MonthlyCashFlowAnalyticsRow[];
}

export interface GetTransactionAnalyticsInput {
  userId: string;
  fromDate: Date;
  toDate: Date;
}

function addCents(current: number, amount: number): number {
  const total = current + amount;
  if (!Number.isSafeInteger(total)) {
    throw new RangeError('O total das movimentações excede o valor numérico seguro.');
  }
  return total;
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function createMonthlyRows(fromDate: Date, toDate: Date): MonthlyCashFlowAnalyticsRow[] {
  const rows: MonthlyCashFlowAnalyticsRow[] = [];
  const current = new Date(fromDate.getFullYear(), fromDate.getMonth(), 1);
  const last = new Date(toDate.getFullYear(), toDate.getMonth(), 1);

  while (current <= last) {
    rows.push({
      key: monthKey(current),
      label: new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' }).format(
        current,
      ),
      inflowCents: 0,
      outflowCents: 0,
    });
    current.setMonth(current.getMonth() + 1);
  }

  return rows;
}

export class GetTransactionAnalytics {
  constructor(private readonly listTransactions: ListTransactions) {}

  async execute({
    userId,
    fromDate,
    toDate,
  }: GetTransactionAnalyticsInput): Promise<TransactionAnalytics> {
    const periodStart = startOfTransactionDay(fromDate);
    const periodEnd = endOfTransactionDay(toDate);
    const filters: TransactionFilters = {
      fromDate: periodStart,
      toDate: periodEnd,
    };
    const transactions: Transaction[] = [];
    let cursor;

    do {
      const page = await this.listTransactions.execute({
        userId,
        filters,
        pageSize: DEFAULT_TRANSACTION_PAGE_SIZE * 5,
        cursor,
      });
      transactions.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    const transfers = TRANSFER_SUBTYPES.map((subtype) => ({
      subtype,
      sentCents: 0,
      receivedCents: 0,
    }));
    const investments = INVESTMENT_SUBTYPES.map((subtype) => ({
      subtype,
      contributionCents: 0,
      redemptionCents: 0,
      yieldCents: 0,
      unclassifiedCents: 0,
    }));
    const categoryTotals = new Map<TransactionCategory | null, number>(
      Object.values(TRANSACTION_CATEGORIES).map((category) => [category, 0]),
    );
    const monthlyCashFlow = createMonthlyRows(periodStart, periodEnd);
    const monthlyTotals = new Map(monthlyCashFlow.map((row) => [row.key, row]));

    for (const transaction of transactions) {
      const transactionMonth = monthlyTotals.get(monthKey(transaction.transactionDate));
      if (transactionMonth) {
        if (transaction.direction === 'inflow') {
          transactionMonth.inflowCents = addCents(
            transactionMonth.inflowCents,
            transaction.amountCents,
          );
        } else {
          transactionMonth.outflowCents = addCents(
            transactionMonth.outflowCents,
            transaction.amountCents,
          );
        }
      }

      if (transaction.type === TRANSACTION_TYPES.TRANSFER && transaction.subtype) {
        const row = transfers.find(({ subtype }) => subtype === transaction.subtype);
        if (row) {
          const key =
            transaction.operation === TRANSFER_OPERATIONS.SENT ? 'sentCents' : 'receivedCents';
          row[key] = addCents(row[key], transaction.amountCents);
        }
      }

      if (transaction.type === TRANSACTION_TYPES.INVESTMENT && transaction.subtype) {
        const row = investments.find(({ subtype }) => subtype === transaction.subtype);
        if (row) {
          const key =
            transaction.operation === INVESTMENT_OPERATIONS.CONTRIBUTION
              ? 'contributionCents'
              : transaction.operation === INVESTMENT_OPERATIONS.REDEMPTION
                ? 'redemptionCents'
                : transaction.operation === INVESTMENT_OPERATIONS.YIELD
                  ? 'yieldCents'
                  : 'unclassifiedCents';
          row[key] = addCents(row[key], transaction.amountCents);
        }
      }

      const isCategorizedOutflow =
        transaction.direction === 'outflow' &&
        (transaction.type === TRANSACTION_TYPES.PAYMENT ||
          (transaction.type === TRANSACTION_TYPES.TRANSFER &&
            transaction.operation === TRANSFER_OPERATIONS.SENT));
      if (isCategorizedOutflow) {
        const category = transaction.category ?? null;
        categoryTotals.set(
          category,
          addCents(categoryTotals.get(category) ?? 0, transaction.amountCents),
        );
      }
    }

    const outflowsByCategory = [...categoryTotals.entries()]
      .filter(([category, amountCents]) => category !== null && amountCents > 0)
      .map(([category, amountCents]) => ({ category, amountCents }));
    const uncategorizedOutflowCents = categoryTotals.get(null) ?? 0;
    if (uncategorizedOutflowCents > 0) {
      outflowsByCategory.push({
        category: null,
        amountCents: uncategorizedOutflowCents,
      });
    }

    return {
      transfers,
      investments,
      outflowsByCategory,
      monthlyCashFlow,
    };
  }
}
