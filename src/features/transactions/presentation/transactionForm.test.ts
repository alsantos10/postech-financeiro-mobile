import {
  formatCurrencyInput,
  parseCurrencyInputToCents,
  parseTransactionAmount,
  transactionFormSchema,
} from './transactionForm';
import { INVESTMENT_OPERATIONS, TRANSACTION_CATEGORIES } from '../domain/Transaction';

const validForm = {
  type: 'investment',
  operation: INVESTMENT_OPERATIONS.CONTRIBUTION,
  subtype: 'Tesouro Direto',
  category: '',
  amount: 'R$ 120,50',
  description: 'Aporte mensal',
};

describe('transactionForm', () => {
  it('formats digits as Brazilian currency with the last two digits as cents', () => {
    expect(formatCurrencyInput('1')).toBe('R$ 0,01');
    expect(formatCurrencyInput('123456')).toBe('R$ 1.234,56');
    expect(parseCurrencyInputToCents('R$ 1.234,56')).toBe(123456);
    expect(parseTransactionAmount('R$ 120,50')).toBe(12050);
  });

  it('requires an expense category and investment operation', () => {
    expect(transactionFormSchema.safeParse(validForm).success).toBe(true);

    expect(
      transactionFormSchema.safeParse({
        ...validForm,
        type: 'payment',
        operation: '',
        subtype: '',
        category: TRANSACTION_CATEGORIES.BILLS_SERVICES,
      }).success,
    ).toBe(true);
    expect(
      transactionFormSchema.safeParse({
        ...validForm,
        type: 'payment',
        operation: '',
        subtype: '',
        category: '',
      }).success,
    ).toBe(false);
    expect(
      transactionFormSchema.safeParse({
        ...validForm,
        operation: '',
      }).success,
    ).toBe(false);
  });

  it('requires a subtype matching the selected transaction type', () => {
    const result = transactionFormSchema.safeParse({
      ...validForm,
      type: 'transfer',
      subtype: 'Tesouro Direto',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path.includes('subtype'))).toBe(true);
    }
  });

  it('rejects invalid or zero-value currency input', () => {
    expect(parseCurrencyInputToCents('R$ 12,3')).toBeNull();
    expect(() => parseTransactionAmount('R$ 0,00')).toThrow(RangeError);
    expect(
      transactionFormSchema.safeParse({ ...validForm, amount: 'R$ 0,00' }).success,
    ).toBe(false);
  });
});
