import { amountToCents, calculateBalanceCents } from './money';

describe('financial amount calculations', () => {
  it('converts decimal amounts to integer cents without floating point drift', () => {
    expect(amountToCents(123.45)).toBe(12345);
    expect(amountToCents(0.1 + 0.2)).toBe(30);
    expect(amountToCents(1.005)).toBe(101);
  });

  it('rejects non-positive, non-finite, and unsafe amounts', () => {
    expect(() => amountToCents(0)).toThrow(RangeError);
    expect(() => amountToCents(-1)).toThrow(RangeError);
    expect(() => amountToCents(0.001)).toThrow(RangeError);
    expect(() => amountToCents(Number.NaN)).toThrow(RangeError);
    expect(() => amountToCents(Number.MAX_VALUE)).toThrow(RangeError);
  });

  it('calculates balances using explicit income and expense directions', () => {
    expect(
      calculateBalanceCents([
        { amountCents: 50000, direction: 'income' },
        { amountCents: 1250, direction: 'expense' },
        { amountCents: 3000, direction: 'expense' },
      ]),
    ).toBe(45750);
  });
});
