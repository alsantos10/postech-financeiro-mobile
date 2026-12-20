export const MAX_TRANSACTION_LOOKBACK_DAYS = 365;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getTransactionDateBounds(referenceDate = new Date()) {
  const maximumDate = startOfDay(referenceDate);
  const minimumDate = new Date(maximumDate);
  minimumDate.setDate(minimumDate.getDate() - MAX_TRANSACTION_LOOKBACK_DAYS);

  const maximumDateEnd = new Date(maximumDate);
  maximumDateEnd.setHours(23, 59, 59, 999);

  return { minimumDate, maximumDate: maximumDateEnd };
}

export function isTransactionDateSelectable(date: Date, referenceDate = new Date()): boolean {
  if (!Number.isFinite(date.getTime())) return false;

  const selectedDate = startOfDay(date);
  const { minimumDate, maximumDate } = getTransactionDateBounds(referenceDate);
  return selectedDate >= minimumDate && selectedDate <= startOfDay(maximumDate);
}

export function resolveTransactionDateForCreate(
  date: Date,
  referenceDate = new Date(),
): { kind: 'today' } | { kind: 'past'; date: Date } {
  if (!isTransactionDateSelectable(date, referenceDate)) {
    throw new RangeError('A data deve estar entre hoje e os últimos 12 meses.');
  }

  const selectedDay = startOfDay(date);
  if (selectedDay.getTime() === startOfDay(referenceDate).getTime()) {
    return { kind: 'today' };
  }

  return { kind: 'past', date: endOfTransactionDay(selectedDay) };
}

export function startOfTransactionDay(date: Date): Date {
  return startOfDay(date);
}

export function endOfTransactionDay(date: Date): Date {
  const end = startOfDay(date);
  end.setHours(23, 59, 59, 999);
  return end;
}

export function formatTransactionDate(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}
