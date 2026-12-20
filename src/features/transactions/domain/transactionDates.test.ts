import {
  endOfTransactionDay,
  formatTransactionDate,
  getTransactionDateBounds,
  isTransactionDateSelectable,
  resolveTransactionDateForCreate,
  startOfTransactionDay,
} from './transactionDates';

describe('transactionDates', () => {
  const today = new Date(2026, 11, 17, 15, 30);

  it('limits selectable dates to today and the previous 12 months', () => {
    const { minimumDate, maximumDate } = getTransactionDateBounds(today);

    expect(minimumDate).toEqual(new Date(2025, 11, 17));
    expect(isTransactionDateSelectable(minimumDate, today)).toBe(true);
    expect(isTransactionDateSelectable(new Date(2025, 11, 16), today)).toBe(false);
    expect(isTransactionDateSelectable(today, today)).toBe(true);
    expect(isTransactionDateSelectable(new Date(2026, 11, 18), today)).toBe(false);
    expect(maximumDate).toEqual(new Date(2026, 11, 17, 23, 59, 59, 999));
  });

  it('formats dates in Brazilian format and normalizes date filter boundaries', () => {
    const date = new Date(2026, 11, 17, 15, 30);

    expect(formatTransactionDate(date)).toBe('17/12/2026');
    expect(startOfTransactionDay(date)).toEqual(new Date(2026, 11, 17));
    expect(endOfTransactionDay(date)).toEqual(new Date(2026, 11, 17, 23, 59, 59, 999));
  });

  it('uses the server time for today and the selected day for a past transaction', () => {
    expect(resolveTransactionDateForCreate(today, today)).toEqual({ kind: 'today' });
    expect(resolveTransactionDateForCreate(new Date(2026, 8, 18), today)).toEqual({
      kind: 'past',
      date: new Date(2026, 8, 18, 23, 59, 59, 999),
    });
    expect(() => resolveTransactionDateForCreate(new Date(2025, 11, 16), today)).toThrow(
      'A data deve estar entre hoje e os últimos 12 meses.',
    );
  });
});
