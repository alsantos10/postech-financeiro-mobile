import type { TransactionDirection } from './Transaction';

export function amountToCents(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new RangeError('O valor deve ser um número positivo.');
  }

  const cents = Math.round((amount + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError('O valor excede o limite seguro para centavos.');
  }
  if (cents <= 0) {
    throw new RangeError('O valor deve ser de pelo menos um centavo.');
  }

  return cents;
}

export function calculateBalanceCents(
  entries: readonly { amountCents: number; direction: TransactionDirection }[],
): number {
  return entries.reduce(
    (balance, entry) =>
      balance + (entry.direction === 'inflow' ? entry.amountCents : -entry.amountCents),
    0,
  );
}
