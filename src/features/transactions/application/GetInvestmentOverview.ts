import {
  INVESTMENT_OPERATIONS,
  INVESTMENT_SUBTYPES,
  TRANSACTION_TYPES,
  type Transaction,
} from '../domain/Transaction';
import { DEFAULT_TRANSACTION_PAGE_SIZE } from '../domain/TransactionQuery';
import { ListTransactions } from './ListTransactions';

export interface InvestmentOverviewRow {
  subtype: (typeof INVESTMENT_SUBTYPES)[number];
  volumeCents: number;
  contributionCents: number;
  redemptionCents: number;
  yieldCents: number;
  unclassifiedCents: number;
}

export interface InvestmentOverview {
  totalVolumeCents: number;
  rows: InvestmentOverviewRow[];
  monthlyProgression: InvestmentMonthlyProgressionPoint[];
}

export interface InvestmentMonthlyProgressionPoint {
  key: string;
  label: string;
  netMovementCents: number;
  cumulativeNetCents: number;
}

function addCents(current: number, amount: number): number {
  const total = current + amount;
  if (!Number.isSafeInteger(total)) {
    throw new RangeError('O total das movimentações excede o valor numérico seguro.');
  }
  return total;
}

export class GetInvestmentOverview {
  constructor(private readonly listTransactions: ListTransactions) {}

  async execute(userId: string): Promise<InvestmentOverview> {
    const rows: InvestmentOverviewRow[] = INVESTMENT_SUBTYPES.map((subtype) => ({
      subtype,
      volumeCents: 0,
      contributionCents: 0,
      redemptionCents: 0,
      yieldCents: 0,
      unclassifiedCents: 0,
    }));
    const monthlyNetMovements = new Map<string, { month: Date; netMovementCents: number }>();
    let cursor;

    do {
      const page = await this.listTransactions.execute({
        userId,
        filters: { type: TRANSACTION_TYPES.INVESTMENT },
        pageSize: DEFAULT_TRANSACTION_PAGE_SIZE * 5,
        cursor,
      });

      for (const transaction of page.items) {
        addTransactionToOverview(rows, monthlyNetMovements, transaction);
      }

      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    return {
      totalVolumeCents: rows.reduce(
        (total, row) => addCents(total, row.volumeCents),
        0,
      ),
      rows,
      monthlyProgression: buildMonthlyProgression(monthlyNetMovements),
    };
  }
}

function addTransactionToOverview(
  rows: InvestmentOverviewRow[],
  monthlyNetMovements: Map<string, { month: Date; netMovementCents: number }>,
  transaction: Transaction,
): void {
  if (transaction.type !== TRANSACTION_TYPES.INVESTMENT) return;

  const netMovementCents =
    transaction.operation === INVESTMENT_OPERATIONS.CONTRIBUTION ||
    transaction.operation === INVESTMENT_OPERATIONS.YIELD
      ? transaction.amountCents
      : transaction.operation === INVESTMENT_OPERATIONS.REDEMPTION
        ? -transaction.amountCents
        : null;
  if (netMovementCents !== null) {
    const month = new Date(
      transaction.transactionDate.getFullYear(),
      transaction.transactionDate.getMonth(),
      1,
    );
    const key = getMonthKey(month);
    const current = monthlyNetMovements.get(key);
    monthlyNetMovements.set(key, {
      month,
      netMovementCents: addCents(current?.netMovementCents ?? 0, netMovementCents),
    });
  }

  if (!transaction.subtype) return;

  const row = rows.find(({ subtype }) => subtype === transaction.subtype);
  if (!row) return;

  const amountKey =
    transaction.operation === INVESTMENT_OPERATIONS.CONTRIBUTION
      ? 'contributionCents'
      : transaction.operation === INVESTMENT_OPERATIONS.REDEMPTION
        ? 'redemptionCents'
        : transaction.operation === INVESTMENT_OPERATIONS.YIELD
          ? 'yieldCents'
          : 'unclassifiedCents';

  row[amountKey] = addCents(row[amountKey], transaction.amountCents);
  row.volumeCents = addCents(row.volumeCents, transaction.amountCents);
}

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function buildMonthlyProgression(
  monthlyNetMovements: Map<string, { month: Date; netMovementCents: number }>,
): InvestmentMonthlyProgressionPoint[] {
  if (monthlyNetMovements.size === 0) return [];

  const firstMonth = [...monthlyNetMovements.values()].reduce(
    (first, movement) => (movement.month < first ? movement.month : first),
    [...monthlyNetMovements.values()][0].month,
  );
  const lastMonth = new Date();
  lastMonth.setDate(1);
  lastMonth.setHours(0, 0, 0, 0);

  const points: InvestmentMonthlyProgressionPoint[] = [];
  let cumulativeNetCents = 0;
  const month = new Date(firstMonth);
  while (month <= lastMonth) {
    const key = getMonthKey(month);
    const netMovementCents = monthlyNetMovements.get(key)?.netMovementCents ?? 0;
    cumulativeNetCents = addCents(cumulativeNetCents, netMovementCents);
    points.push({
      key,
      label: new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' }).format(month),
      netMovementCents,
      cumulativeNetCents,
    });
    month.setMonth(month.getMonth() + 1);
  }

  return points;
}
